/**
 * Conta gerenciada pelos produtos NeuraFlow.
 *
 * NeuraBot e NeuraWave trabalham na conta do cliente (WhatsApp/Telegram, Instagram/TikTok).
 * Em vez de pedir chave de API, a compra pede só:
 *   - o nome de usuário (@) da conta;
 *   - o e-mail dessa conta;
 *   - em quais redes o produto vai atuar.
 * Depois da compra, o NeuraManager mostra esses dados e o botão "Autorizar" de cada rede
 * (login oficial da rede, sem senha passando pela NeuraField).
 *
 * O NeuraSheet não precisa de nada disso: é usado direto no NeuraManager.
 */
const db = require('../db');
const AppError = require('../utils/AppError');

const REGRAS = {
  neurabot: { nome: 'NeuraBot', redes: ['whatsapp', 'telegram'] },
  neurawave: { nome: 'NeuraWave', redes: ['instagram', 'tiktok'] },
};

const exige = (slug) => Boolean(REGRAS[slug]);

/**
 * Confere os dados de ativação de um produto. Devolve o objeto limpo (ou null se o produto não precisa).
 * @param {string} slug
 * @param {{ usuario: string, email: string, redes: string[] } | undefined} dados  (já passou pelo zod)
 */
function validar(slug, dados) {
  const regra = REGRAS[slug];
  if (!regra) return null;
  if (!dados) {
    throw new AppError(`Informe o usuário e o e-mail da conta que o ${regra.nome} vai gerenciar.`, 422, 'ativacao');
  }
  const redes = [...new Set(dados.redes)].filter((r) => regra.redes.includes(r));
  if (!redes.length) {
    throw new AppError(`Escolha onde o ${regra.nome} vai atuar: ${regra.redes.join(' ou ')}.`, 422, 'ativacao.redes');
  }
  return { usuario: dados.usuario, email: dados.email, redes };
}

/** Grava a conta gerenciada do produto (chamado quando o pagamento é aprovado, dentro da transação). */
async function salvar(q, userId, slug, ativacao) {
  await q.query(
    `INSERT INTO product_settings (user_id, produto, ativacao) VALUES ($1, $2, $3::jsonb)
     ON CONFLICT (user_id, produto) DO UPDATE SET ativacao = EXCLUDED.ativacao`,
    [userId, slug, JSON.stringify(ativacao)]);
}

async function ler(userId, slug) {
  const { rows } = await db.query(
    'SELECT ativacao, config, updated_at FROM product_settings WHERE user_id = $1 AND produto = $2', [userId, slug]);
  return { ativacao: rows[0]?.ativacao || null, config: rows[0]?.config || {}, atualizadoEm: rows[0]?.updated_at || null };
}

/** Mescla a configuração nova (por seção: notificacoes, personalizacao, acessibilidade) com a que já existe. */
async function salvarConfig(userId, slug, { config, ativacao }) {
  const { rows } = await db.query(
    `INSERT INTO product_settings (user_id, produto, config, ativacao)
     VALUES ($1, $2, COALESCE($3::jsonb, '{}'::jsonb), $4::jsonb)
     ON CONFLICT (user_id, produto) DO UPDATE SET
       config = product_settings.config || COALESCE($3::jsonb, '{}'::jsonb),
       ativacao = COALESCE($4::jsonb, product_settings.ativacao)
     RETURNING ativacao, config, updated_at`,
    [userId, slug, config ? JSON.stringify(config) : null, ativacao ? JSON.stringify(ativacao) : null]);
  return { ativacao: rows[0].ativacao, config: rows[0].config, atualizadoEm: rows[0].updated_at };
}

module.exports = { REGRAS, exige, validar, salvar, ler, salvarConfig };
