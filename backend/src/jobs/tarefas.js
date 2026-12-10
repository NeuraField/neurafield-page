/**
 * Tarefas diárias (ligue com TAREFAS=true; rode em UMA instância só).
 *
 *   backups      cópia automática dos dados de quem tem plano (Essencial guarda 7 dias, Core 30).
 *   metricasNF   manda os números do dia da NF para uma planilha da NeuraSheet da própria NF
 *                (fonte de "entrada": NF_METRICAS_URL + NF_METRICAS_TOKEN). É assim que os dados chegam
 *                sozinhos na NeuraSheet: a NF usa o próprio produto.
 */
const db = require('../db');
const env = require('../config/env');
const users = require('../repositories/users.repo');
const seguranca = require('../services/seguranca.service');

const UM_DIA = 24 * 60 * 60 * 1000;

async function backups() {
  const { rows } = await db.query(
    `SELECT u.id FROM users u WHERE u.ativo AND (
       (u.plano <> 'gratuito' AND (u.plano_expira_em IS NULL OR u.plano_expira_em > now()))
       OR lower(u.email) = ANY($1::text[]))
     AND NOT EXISTS (SELECT 1 FROM user_backups b WHERE b.user_id = u.id AND b.origem = 'automatico'
                     AND b.created_at > now() - interval '20 hours')`, [env.OWNER_EMAILS]);
  let feitos = 0;
  for (const { id } of rows) {
    try {
      await seguranca.criarBackup(await users.findById(id), 'automatico');
      feitos += 1;
    } catch (err) {
      console.error(`Backup automático de ${id} falhou:`, err.message);
    }
  }
  return feitos;
}

/** Avisa por e-mail quem está a 1–2 dias do fim do teste grátis (a tarefa roda 1x por dia: cada um recebe uma vez). */
async function avisoFimDoTeste() {
  const { rows } = await db.query(
    `SELECT id FROM users WHERE ativo AND plano = 'teste'
       AND plano_expira_em > now() + interval '1 day' AND plano_expira_em <= now() + interval '2 days'`);
  const email = require('../services/email.service');
  for (const { id } of rows) await email.enviarTesteAcabando(await users.findById(id));
  return rows.length;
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

async function rodar() {
  for (const [nome, tarefa] of [['backups', backups], ['avisoFimDoTeste', avisoFimDoTeste], ['metricasNF', metricasNF]]) {
    try {
      const r = await tarefa();
      console.log(`🗓  Tarefa ${nome}: ${r}`);
    } catch (err) {
      console.error(`🗓  Tarefa ${nome} falhou:`, err.message);
    }
  }
}

/** Roda 1 minuto depois de subir e depois a cada 24 h. */
function iniciar() {
  setTimeout(rodar, 60_000).unref();
  setInterval(rodar, UM_DIA).unref();
}

module.exports = { iniciar, rodar, backups, avisoFimDoTeste, metricasNF, linhaDoDia };
