/**
 * Avisos dos produtos para o cliente: aparecem no sino do site e, se a pessoa quiser, vão por e-mail.
 * Quem manda é a neura-api (POST /interno/eventos): alguém pediu uma pessoa no NeuraBot, um post falhou, a IA do mês
 * está acabando.
 */
const db = require('../db');
const users = require('../repositories/users.repo');
const emailService = require('./email.service');

/** Produto de cada tipo de aviso: é nele (aba Personalizar) que a pessoa liga ou desliga os e-mails. */
const PRODUTO_DO_TIPO = { pediu_humano: 'neurabot', post_erro: 'neurawave' };
exports.TIPOS = ['pediu_humano', 'post_erro', 'cota'];

/** Opção que nunca foi salva conta como ligada: é assim que ela aparece na tela. */
async function querEmail(userId, { tipo, link }) {
  const produto = PRODUTO_DO_TIPO[tipo] || /^\/neuramanager\/(neurabot|neurasheet|neurawave)/.exec(link || '')?.[1];
  if (!produto) return true;
  const { rows } = await db.query('SELECT config FROM product_settings WHERE user_id = $1 AND produto = $2', [userId, produto]);
  const n = rows[0]?.config?.notificacoes || {};
  return n.email !== false && !(tipo === 'cota' && n.alertas === false);
}

/** Grava o aviso. Devolve null se a conta não existe mais e false se este aviso já tinha chegado. */
exports.receber = async ({ id, usuario, tipo, titulo, texto, link }) => {
  const user = await users.findById(usuario);
  if (!user?.ativo) return null;
  const { rowCount } = await db.query(
    `INSERT INTO notificacoes (id, user_id, tipo, titulo, texto, link) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (id) DO NOTHING RETURNING id`, [id, user.id, tipo, titulo, texto, link || null]);
  if (!rowCount) return false;
  // O aviso pode trazer a mensagem de um cliente: só vai para e-mail confirmado
  if (user.email_verificado && await querEmail(user.id, { tipo, link })) {
    emailService.enviarAvisoProduto(user, { titulo, texto, link }).catch(() => {});
  }
  return true;
};

exports.listar = async (userId) => {
  const { rows } = await db.query(
    `SELECT id, tipo, titulo, texto, link, lida_em, created_at,
            (count(*) FILTER (WHERE lida_em IS NULL) OVER ())::int AS nao_lidas
     FROM notificacoes WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30`, [userId]);
  return {
    itens: rows.map((n) => ({ id: n.id, tipo: n.tipo, titulo: n.titulo, texto: n.texto, link: n.link,
      lida: Boolean(n.lida_em), criadoEm: n.created_at })),
    naoLidas: rows[0]?.nao_lidas || 0,
  };
};

exports.marcarLidas = (userId) =>
  db.query('UPDATE notificacoes SET lida_em = now() WHERE user_id = $1 AND lida_em IS NULL', [userId]);

exports.limpar = () => db.query("DELETE FROM notificacoes WHERE created_at < now() - interval '90 days'");
