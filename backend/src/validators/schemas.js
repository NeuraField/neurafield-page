/** Formatos aceitos em cada rota (zod). Use com o middleware `validar(schema)`. */
const { z } = require('zod');

const email = z.string({ error: 'E-mail é obrigatório' }).trim().toLowerCase()
  .max(254, 'E-mail muito longo').email('E-mail inválido');

// Mesma regra da barra de força do frontend
const senhaForte = z.string({ error: 'Senha é obrigatória' })
  .min(8, 'A senha deve ter no mínimo 8 caracteres')
  .max(128, 'A senha deve ter no máximo 128 caracteres')
  .refine((s) => /[A-Za-z]/.test(s) && /[0-9]/.test(s), 'Use letras e números na senha');

const nome = z.string({ error: 'Nome é obrigatório' }).trim()
  .min(2, 'Nome muito curto').max(80, 'Nome muito longo');

exports.cadastro = z.object({ nome, email, senha: senhaForte });

exports.login = z.object({ email, senha: z.string({ error: 'Senha é obrigatória' }).min(1, 'Senha é obrigatória').max(128) });

exports.recuperarSenha = z.object({ email });

exports.redefinirSenha = z.object({ token: z.string().min(20).max(200), senha: senhaForte });

exports.atualizarPerfil = z.object({ nome: nome.optional(), email: email.optional() })
  .refine((d) => d.nome || d.email, 'Nada para atualizar');

exports.trocarSenha = z.object({ atual: z.string().min(1, 'Informe a senha atual'), nova: senhaForte });

exports.preferencias = z.object({
  fontSize: z.union([z.literal(14), z.literal(15), z.literal(18), z.literal(21)]).optional(),
  theme: z.enum(['dark', 'light', 'contrast']).optional(),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  font: z.enum(['dm', 'atkinson', 'lexend']).optional(),
  readAloud: z.boolean().optional(),
  reduceMotion: z.boolean().optional(),
  underlineLinks: z.boolean().optional(),
  sounds: z.boolean().optional(),
}).strict();

const slug = z.string().trim().min(1).max(60).regex(/^[a-z0-9-]+$/, 'Item inválido');

exports.checkout = z.object({
  itens: z.array(z.discriminatedUnion('tipo', [
    z.object({ tipo: z.literal('plano'), slug, ciclo: z.enum(['mensal', 'anual']).default('mensal') }),
    z.object({ tipo: z.literal('produto'), slug, quantidade: z.number().int().min(1).max(20).default(1) }),
  ])).min(1, 'O carrinho está vazio').max(10, 'Máximo de 10 itens por pedido'),
});

exports.uuidParam = z.object({ id: z.string().uuid('Identificador inválido') });

// ─── Administração do catálogo ──────────────────────────────
const centavos = z.number({ error: 'Informe o preço' }).int('Preço inválido').min(0, 'O preço não pode ser negativo')
  .max(100_000_000, 'Preço muito alto');
const textoCurto = (max, rotulo) => z.string({ error: `${rotulo} é obrigatório` }).trim()
  .min(2, `${rotulo} muito curto`).max(max, `${rotulo} muito longo`);
const descricao = z.string().trim().max(600, 'Descrição muito longa').nullable();

const produtoBase = {
  nome: textoCurto(120, 'Nome'),
  descricao: descricao.optional(),
  categoria: z.enum(['software', 'servico', 'pacote', 'integracao'], { error: 'Categoria inválida' }),
  preco: centavos,
  recorrencia: z.enum(['mensal', 'anual', 'unico'], { error: 'Recorrência inválida' }).default('mensal'),
  destaque: z.boolean().default(false),
};
const algumCampo = (d) => Object.values(d).some((v) => v !== undefined);

exports.produtoNovo = z.object(produtoBase).strict();
exports.produtoEdicao = z.object({
  nome: produtoBase.nome.optional(),
  descricao: descricao.optional(),
  categoria: produtoBase.categoria.optional(),
  preco: centavos.optional(),
  recorrencia: z.enum(['mensal', 'anual', 'unico']).optional(),
  destaque: z.boolean().optional(),
}).strict().refine(algumCampo, 'Nada para atualizar');

const recursos = z.array(z.string().trim().min(1).max(120)).max(20, 'Máximo de 20 recursos');
exports.planoNovo = z.object({
  nome: textoCurto(80, 'Nome'),
  descricao: descricao.optional(),
  precoMensal: centavos,
  precoAnual: centavos,
  recursos: recursos.default([]),
  destaque: z.boolean().default(false),
}).strict();
exports.planoEdicao = z.object({
  nome: textoCurto(80, 'Nome').optional(),
  descricao: descricao.optional(),
  precoMensal: centavos.optional(),
  precoAnual: centavos.optional(),
  recursos: recursos.optional(),
  destaque: z.boolean().optional(),
}).strict().refine(algumCampo, 'Nada para atualizar');

exports.slugParam = z.object({ slug });
