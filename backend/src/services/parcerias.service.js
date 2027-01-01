/** Pedidos de parceria do NeuraPartners: o formulário grava aqui, a equipe vê e responde pelo painel da NF. */
const db = require('../db');
const env = require('../config/env');
const emailService = require('./email.service');
const AppError = require('../utils/AppError');
const { imagemValida } = require('../utils/imagem');

const PORTES = { mei: 'MEI', micro: 'Microempresa', pequena: 'Pequena empresa', media: 'Média empresa', grande: 'Grande empresa' };
const STATUS = ['nova', 'conversando', 'aprovada', 'recusada'];

const publico = (r) => ({
  id: r.id, nome: r.nome, empresa: r.empresa, porte: r.porte, sobre: r.sobre, motivo: r.motivo, oferece: r.oferece,
  recebe: r.recebe, email: r.email, telefone: r.telefone, redeSocial: r.rede_social, maisSobre: r.mais_sobre,
  status: r.status, criadoEm: r.created_at, atualizadoEm: r.updated_at,
  destaque: { nome: r.destaque_nome, frase: r.destaque_frase, site: r.destaque_site, logo: r.destaque_logo,
    autorizado: Boolean(r.autorizada_em), noAr: r.no_ar },
});
// O que vai para o site: nada do pedido (contato, respostas), só o que foi escrito para aparecer
const doSite = (r) => ({ id: r.id, nome: r.destaque_nome, frase: r.destaque_frase, site: r.destaque_site, logo: r.destaque_logo, nivel: r.nivel });

/** Grava o pedido e avisa a equipe (ADMIN_EMAILS) por e-mail. */
exports.criar = async (d) => {
  const { rows } = await db.query(
    `INSERT INTO parcerias (nome, empresa, porte, sobre, motivo, oferece, recebe, email, telefone, rede_social, mais_sobre)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
    [d.nome, d.empresa, d.porte, d.sobre, d.motivo, d.oferece, d.recebe, d.email, d.telefone, d.redeSocial || null, d.maisSobre || null]);
  const p = publico(rows[0]);
  for (const para of env.ADMIN_EMAILS) emailService.enviarNovaParceria(para, p, PORTES[p.porte]).catch(() => {});
  return p;
};

exports.listar = async () =>
  (await db.query(`SELECT * FROM parcerias ORDER BY (status = 'nova') DESC, created_at DESC LIMIT 300`)).rows.map(publico);

/** Sair de "aprovada" também tira a empresa do site; voltar não a recoloca sozinha. */
exports.mudarStatus = async (id, status) =>
  (await db.query("UPDATE parcerias SET status = $2::text, no_ar = no_ar AND $2::text = 'aprovada' WHERE id = $1", [id, status])).rowCount > 0;

/**
 * Parceiros que aparecem no NeuraPartners: aprovados, autorizados e no ar, do nível mais alto para o mais baixo. O nível é o
 * da conta com o mesmo e-mail do pedido; se a empresa usa outro e-mail na conta, aparece sem nível.
 */
exports.emDestaque = async () =>
  (await db.query(`SELECT p.id, p.destaque_nome, p.destaque_frase, p.destaque_site, p.destaque_logo, u.parceiro_nivel AS nivel
     FROM parcerias p LEFT JOIN users u ON u.email = lower(p.email) AND u.ativo AND u.email_verificado AND u.cargo = 'parceiro'
     WHERE p.no_ar AND p.status = 'aprovada' ORDER BY u.parceiro_nivel DESC NULLS LAST, p.autorizada_em LIMIT 24`)).rows.map(doSite);

/** Grava o que aparece no site. Só para parceria aprovada. */
exports.salvarDestaque = async (id, d) => {
  if (d.logo && !imagemValida(d.logo)) throw new AppError('Este arquivo não é uma imagem válida.', 422, 'logo');
  const { rows } = await db.query(
    `UPDATE parcerias SET destaque_nome = $2, destaque_frase = $3, destaque_site = $4,
       destaque_logo = CASE WHEN $5 THEN $6 ELSE destaque_logo END,
       autorizada_em = CASE WHEN $7 THEN COALESCE(autorizada_em, now()) END, no_ar = $8
     WHERE id = $1 AND status = 'aprovada' RETURNING *`,
    [id, d.nome, d.frase, d.site || null, d.logo !== undefined, d.logo || null, d.autorizado, d.noAr]);
  if (!rows[0]) throw new AppError('Aprove a parceria antes de mostrar a empresa no site.', 409);
  return publico(rows[0]);
};

exports.PORTES = PORTES;
exports.STATUS = STATUS;
