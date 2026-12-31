/**
 * Exclusão da conta (LGPD, art. 18). Ordem:
 *   1. confere a senha (e o 2º fator, se ligado);
 *   2. cancela as assinaturas no Mercado Pago: se não der, para aqui (nunca apagar e continuar cobrando);
 *   3. pede à neura-api para apagar tudo dos produtos (canais, conversas, posts, planilhas, memórias);
 *   4. apaga os dados da conta no site. Pedidos, assinaturas e comissões são registros fiscais e ficam guardados por 5
 *      anos, então, se existirem, a conta é anonimizada (sem nome, e-mail, senha nem foto) em vez de apagada. Se a
 *      NF ainda deve comissão à pessoa, o contato dela fica num chamado do Suporte até acertar.
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../db');
const env = require('../config/env');
const cargos = require('../config/cargos');
const seg = require('./seguranca.service');
const orders = require('./orders.service');
const beneficios = require('./beneficios.service');
const indicacoes = require('./indicacoes.service');
const avisos = require('./avisosPagamento.service');
const neuraflow = require('./neuraflow.service');
const emailService = require('./email.service');
const AppError = require('../utils/AppError');

// Tudo que é só da conta (o que tem ON DELETE CASCADE apaga sozinho quando a conta some de vez)
const TABELAS_DA_CONTA = ['password_resets', 'user_products', 'api_keys', 'product_settings', 'recovery_codes', 'passkeys',
  'auth_challenges', 'security_events', 'user_backups', 'email_verificacoes', 'depoimentos', 'notificacoes'];

exports.excluir = async (user, { senha, codigo }) => {
  if (cargos.cargoDe(user) === 'dono') {
    throw new AppError('A conta do dono não pode ser excluída pelo site. Tire o e-mail de ADMIN_EMAILS no Render primeiro.', 409);
  }
  await seg.confereSenha(user.id, senha);
  if (user.two_factor_ativo) await seg.conferirCodigo(user, codigo);

  // 2. Assinaturas: parar as cobranças antes de qualquer coisa
  const { rows: subs } = await db.query(
    `SELECT id, gateway_preapproval_id FROM subscriptions WHERE user_id = $1
       AND (status <> 'cancelada' OR (gateway_preapproval_id IS NOT NULL AND gateway_cancelada_em IS NULL))`, [user.id]);
  for (const s of subs) {
    if (!(await orders.cancelarNoMP(s))) {
      throw new AppError('Não foi possível cancelar sua assinatura agora, então a conta não foi excluída. Tente de novo em instantes.', 502);
    }
    await db.query(
      `UPDATE subscriptions SET status = 'cancelada', cancelada_em = COALESCE(cancelada_em, now()), updated_at = now() WHERE id = $1`, [s.id]);
  }

  // 3. Dados dos produtos (a neura-api pode estar dormindo no plano grátis: espera até 90 s)
  try {
    await neuraflow.chamar('DELETE', '/v1/neura/conta', { user, tempo: 90_000 });
  } catch (err) {
    if (env.isProd) {
      console.error('❌ Exclusão de conta: a neura-api não apagou os dados:', err.message);
      throw new AppError('Os produtos estão fora do ar agora, então a conta não foi excluída. Tente de novo em alguns minutos.', 503);
    }
    console.warn(`⚠️  neura-api fora do ar (${err.message}); fora de produção a exclusão segue sem ela.`);
  }

  // 4. Dados da conta no site
  const { email, nome } = user;
  const deveComissao = await db.transaction(async (q) => {
    // Teste grátis e desconto não voltam se a pessoa criar a conta de novo (só um hash fica; ver beneficios.service)
    const { rows: [pagou] } = await q.query('SELECT 1 FROM orders WHERE user_id = $1 AND pago_em IS NOT NULL LIMIT 1', [user.id]);
    if (user.teste_usado_em) await beneficios.registrar(email, 'teste', q);
    if (pagou) await beneficios.registrar(email, 'desconto', q);
    const { rows } = await q.query(
      `SELECT (SELECT count(*) FROM orders WHERE user_id = $1) + (SELECT count(*) FROM subscriptions WHERE user_id = $1)
         + (SELECT count(*) FROM comissoes WHERE user_id = $1) AS n`, [user.id]);
    for (const t of TABELAS_DA_CONTA) await q.query(`DELETE FROM ${t} WHERE user_id = $1`, [user.id]);
    // Reembolso já pedido continua valendo: o chamado fica, sem o e-mail, até a equipe fechar (jobs/tarefas apaga depois)
    await q.query(`DELETE FROM support_tickets WHERE user_id = $1 AND NOT (conversa_id LIKE 'desistencia-%' AND status <> 'fechado')`, [user.id]);
    await q.query(`UPDATE support_tickets SET email = NULL, resumo = resumo || E'\n(A pessoa excluiu a conta depois de pedir.)' WHERE user_id = $1`, [user.id]);
    const emAberto = await indicacoes.encerrar(user, q);   // depois dos chamados: pode abrir um
    if (Number(rows[0].n) === 0) {
      await q.query('DELETE FROM users WHERE id = $1', [user.id]);
      return false;
    }
    const senhaInutil = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 4);
    await q.query(
      `UPDATE users SET nome = 'Conta excluída', email = $2, senha_hash = $3, foto_url = NULL, cargo = NULL, ativo = false,
         email_verificado = false, plano = 'gratuito', plano_expira_em = NULL, preferencias = '{}'::jsonb,
         two_factor_ativo = false, two_factor_secret = NULL, ultimo_login_em = NULL, sessao_versao = sessao_versao + 1,
         origem = NULL, codigo_indicacao = NULL, comissao_pct = NULL
       WHERE id = $1`,
      [user.id, `excluida-${user.id}@conta-excluida.invalid`, senhaInutil]);
    return emAberto;
  });

  // Sem nome nem e-mail: este texto também vai para o log
  if (deveComissao) {
    await avisos.alertarEquipe(`comissao-conta-excluida:${user.id}`, 'comissão em aberto de uma conta excluída',
      'Alguém que indicava clientes excluiu a conta e ainda tem comissão para receber. O contato está no Painel da NF, em Suporte.');
  }

  emailService.enviarContaExcluida({ email, nome }).catch(() => {});
};
