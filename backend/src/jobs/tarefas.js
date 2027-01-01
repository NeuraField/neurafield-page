/**
 * Tarefas automáticas (ligue com TAREFAS=true; rode em UMA instância só).
 *
 * A rodada acontece 1 minuto depois de subir e a cada 6 horas. A API reinicia a qualquer momento, então cada tarefa
 * guarda NO BANCO o que já fez: rodar de novo não repete e-mail, backup nem linha na planilha. São poucas rodadas de
 * propósito: cada uma acorda o banco (e às vezes a neura-api), e as horas grátis são contadas.
 *
 *   backups      cópia automática dos dados de quem tem plano (Essencial guarda 7 dias, Core 30).
 *   metricasNF   manda os números do dia da NF para uma planilha da NeuraSheet da própria NF
 *                (fonte de "entrada": NF_METRICAS_URL + NF_METRICAS_TOKEN). É assim que os dados chegam
 *                sozinhos na NeuraSheet: a NF usa o próprio produto.
 *   sincronizarContas  conta para a neura-api quem ainda tem acesso (quem saiu da lista para de usar a IA)
 *   niveisDeParceiro   sobe (ou desce) o nível de quem trouxe clientes, quando passa o prazo de desistência de cada um
 *   limpeza            apaga avisos velhos, tentativas de senha e contadores
 *
 * O despertador (services/despertador.service.js) corre à parte: acorda a neura-api na hora de cada post agendado.
 */
const db = require('../db');
const env = require('../config/env');
const users = require('../repositories/users.repo');
const seguranca = require('../services/seguranca.service');
const contadores = require('../services/contadores.service');
const despertador = require('../services/despertador.service');
const { sincronizarContas } = require('../services/sincronia.service');

const SEIS_HORAS = 6 * 60 * 60 * 1000;

async function backups() {
  const { rows } = await db.query(
    `SELECT u.id FROM users u WHERE u.ativo AND (
       (u.plano <> 'gratuito' AND (u.plano_expira_em IS NULL OR u.plano_expira_em > now()))
       OR (u.email_verificado AND lower(u.email) = ANY($1::text[])))
     AND NOT EXISTS (SELECT 1 FROM user_backups b WHERE b.user_id = u.id AND b.origem = 'automatico'
                     AND b.created_at > now() - interval '20 hours')`, [env.OWNER_EMAILS]);
  let feitos = 0;
  for (const { id } of rows) {
    try {
      await seguranca.criarBackup(await users.findById(id), 'automatico');
      feitos += 1;
    } catch (err) {
      console.error(`Backup automático de ${id} falhou:`, err.message);
      // Produtos fora do ar: as outras contas falhariam igual, uma por uma. A próxima rodada tenta de novo.
      if (err.status === 503) break;
    }
  }
  return feitos;
}

/** Avisa por e-mail quem está nos últimos 2 dias do teste grátis. Uma vez por conta (users.aviso_teste_em). */
async function avisoFimDoTeste() {
  // Marca antes de enviar: se a API cair no meio, ninguém recebe duas vezes
  const { rows } = await db.query(
    `UPDATE users SET aviso_teste_em = now() WHERE ativo AND plano = 'teste' AND aviso_teste_em IS NULL
       AND plano_expira_em > now() AND plano_expira_em <= now() + interval '2 days' RETURNING id`);
  const email = require('../services/email.service');
  let enviados = 0;
  for (const { id } of rows) {
    if (await email.enviarTesteAcabando(await users.findById(id))) enviados += 1;
    else await db.query('UPDATE users SET aviso_teste_em = NULL WHERE id = $1', [id]);   // não saiu: tenta na próxima
  }
  return enviados;
}

/** Uma linha por dia com os números principais da NF. */
async function linhaDoDia() {
  const { rows: [n] } = await db.query(`
    SELECT
      (SELECT count(*) FROM users WHERE ativo)::int AS clientes,
      (SELECT count(*) FROM users WHERE created_at > now() - interval '1 day')::int AS novos_clientes,
      (SELECT count(*) FROM users WHERE plano = 'essencial' AND (plano_expira_em IS NULL OR plano_expira_em > now()))::int AS plano_essencial,
      (SELECT count(*) FROM users WHERE plano = 'core' AND (plano_expira_em IS NULL OR plano_expira_em > now()))::int AS plano_core,
      (SELECT count(*) FROM users WHERE plano = 'teste' AND plano_expira_em > now())::int AS em_teste,
      (SELECT count(*) FROM orders WHERE status = 'pago' AND pago_em > now() - interval '1 day')::int AS pedidos_pagos,
      (SELECT COALESCE(sum(total_centavos), 0) FROM orders WHERE status = 'pago' AND pago_em > now() - interval '1 day')::bigint AS receita_centavos,
      (SELECT count(*) FROM support_tickets WHERE status = 'aberto')::int AS chamados_abertos`);
  return { data: new Date().toISOString().slice(0, 10), ...n, receita_reais: Number(n.receita_centavos) / 100 };
}

async function metricasNF() {
  if (!env.NF_METRICAS_URL || !env.NF_METRICAS_TOKEN) return false;
  const linha = await linhaDoDia();
  delete linha.receita_centavos;
  const r = await fetch(env.NF_METRICAS_URL, {
    method: 'POST', signal: AbortSignal.timeout(30_000),
    headers: { Authorization: `Bearer ${env.NF_METRICAS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify([linha]),
  });
  if (!r.ok) throw new Error(`NeuraSheet respondeu ${r.status}`);
  return true;
}

async function limpeza() {
  await require('../services/notificacoes.service').limpar();
  await require('../services/tentativas.service').limpar();
  await contadores.limpar();
  // Quem excluiu a conta: o chamado some quando a equipe fecha, ou quando já respondeu e o dinheiro do reembolso voltou
  await db.query(
    `DELETE FROM support_tickets t USING users u WHERE u.id = t.user_id AND u.email LIKE 'excluida-%@conta-excluida.invalid'
       AND (t.status = 'fechado' OR (t.status = 'respondido' AND t.conversa_id LIKE 'desistencia-%' AND NOT EXISTS (
         SELECT 1 FROM orders o WHERE t.conversa_id = 'desistencia-' || o.id AND o.status = 'pago')))`);
  await require('../services/indicacoes.service').limpar();
  return 'ok';
}

/** Falha numa tarefa não derruba as outras nem a API. */
async function executar(nome, tarefa) {
  try {
    console.log(`🗓  Tarefa ${nome}: ${await tarefa()}`);
  } catch (err) {
    console.error(`🗓  Tarefa ${nome} falhou:`, err.message);
  }
}

async function rodar() {
  await executar('avisoFimDoTeste', avisoFimDoTeste);
  await executar('cobrancas', () => require('../services/cobranca.service').rodar());   // pagamentos que o aviso não trouxe
  await executar('niveisDeParceiro', () => require('../services/indicacoes.service').atualizarNiveis());   // antes de sincronizar
  await executar('sincronizarContas', () => contadores.umaVezPorDia('sincronizarContas', sincronizarContas));
  await executar('backups', backups);
  await executar('metricasNF', () => contadores.umaVezPorDia('metricasNF', metricasNF));
  await executar('limpeza', limpeza);
}

function iniciar() {
  setTimeout(despertador.conferir, 30_000).unref();   // um post pode vencer logo depois de um deploy
  setTimeout(rodar, 60_000).unref();
  // Depois de subir manda sempre: um deploy pode ter mudado a regra de quem tem acesso
  setTimeout(() => executar('sincronizarContas (ao subir)', sincronizarContas), 5 * 60_000).unref();
  setInterval(rodar, SEIS_HORAS).unref();
}

module.exports = { iniciar, rodar, limpeza, backups, avisoFimDoTeste, metricasNF, linhaDoDia };
