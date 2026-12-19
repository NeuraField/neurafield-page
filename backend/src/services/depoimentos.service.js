/** Depoimentos de clientes: cada conta escreve um; a equipe aprova no painel e só os aprovados vão para o site. */
const db = require('../db');

const STATUS = ['pendente', 'aprovado', 'recusado'];

const doCliente = (r) => r && ({
  nomeExibido: r.nome_exibido, detalhe: r.detalhe, nota: r.nota, texto: r.texto, status: r.status, atualizadoEm: r.updated_at,
});
// O que vai para o site público: sem id de conta nem e-mail
const doSite = (r) => ({ id: r.id, nomeExibido: r.nome_exibido, detalhe: r.detalhe, nota: r.nota, texto: r.texto, em: r.updated_at });

exports.meu = async (userId) =>
  doCliente((await db.query('SELECT * FROM depoimentos WHERE user_id = $1', [userId])).rows[0]) || null;

/** Cria ou edita o depoimento da conta. Sempre volta para "pendente" até a equipe olhar de novo. */
exports.salvar = async (userId, d) => {
  const { rows } = await db.query(
    `INSERT INTO depoimentos (user_id, nome_exibido, detalhe, nota, texto) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id) DO UPDATE SET nome_exibido = EXCLUDED.nome_exibido, detalhe = EXCLUDED.detalhe,
       nota = EXCLUDED.nota, texto = EXCLUDED.texto, status = 'pendente'
     RETURNING *`,
    [userId, d.nomeExibido, d.detalhe || null, d.nota, d.texto]);
  return doCliente(rows[0]);
};

exports.apagar = async (userId) => (await db.query('DELETE FROM depoimentos WHERE user_id = $1', [userId])).rowCount > 0;

exports.publicos = async () =>
  (await db.query(`SELECT d.* FROM depoimentos d JOIN users u ON u.id = d.user_id
                   WHERE d.status = 'aprovado' AND u.ativo ORDER BY d.nota DESC, d.updated_at DESC LIMIT 24`)).rows.map(doSite);

/** Todos, para a equipe moderar (pendentes primeiro). */
exports.listar = async () => {
  const { rows } = await db.query(
    `SELECT d.*, u.email FROM depoimentos d JOIN users u ON u.id = d.user_id
     ORDER BY (d.status = 'pendente') DESC, d.updated_at DESC LIMIT 300`);
  return rows.map((r) => ({ ...doSite(r), email: r.email, status: r.status }));
};

exports.mudarStatus = async (id, status) =>
  (await db.query('UPDATE depoimentos SET status = $2 WHERE id = $1', [id, status])).rowCount > 0;

exports.STATUS = STATUS;
