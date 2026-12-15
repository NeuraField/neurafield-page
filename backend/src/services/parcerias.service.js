/** Pedidos de parceria do NeuraPartners: o formulário grava aqui, a equipe vê e responde pelo painel da NF. */
const db = require('../db');
const env = require('../config/env');
const emailService = require('./email.service');

const PORTES = { mei: 'MEI', micro: 'Microempresa', pequena: 'Pequena empresa', media: 'Média empresa', grande: 'Grande empresa' };
const STATUS = ['nova', 'conversando', 'aprovada', 'recusada'];

const publico = (r) => ({
  id: r.id, nome: r.nome, empresa: r.empresa, porte: r.porte, sobre: r.sobre, motivo: r.motivo, oferece: r.oferece,
  recebe: r.recebe, email: r.email, telefone: r.telefone, redeSocial: r.rede_social, maisSobre: r.mais_sobre,
  status: r.status, criadoEm: r.created_at, atualizadoEm: r.updated_at,
});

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

exports.mudarStatus = async (id, status) =>
  (await db.query('UPDATE parcerias SET status = $2 WHERE id = $1', [id, status])).rowCount > 0;

exports.PORTES = PORTES;
exports.STATUS = STATUS;
