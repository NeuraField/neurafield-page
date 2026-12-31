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

// O aceite dos Termos de Uso e da Política de Privacidade é obrigatório para criar a conta
exports.cadastro = z.object({
  nome, email, senha: senhaForte,
  aceiteTermos: z.literal(true, { error: 'Para criar a conta, aceite os Termos de Uso e a Política de Privacidade' }),
  // Link de indicação (?de=ana). Um valor estranho não pode impedir o cadastro: vira "sem origem"
  origem: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,30}$/).optional().catch(undefined),
});

exports.login = z.object({ email, senha: z.string({ error: 'Senha é obrigatória' }).min(1, 'Senha é obrigatória').max(128) });

exports.recuperarSenha = z.object({ email });

// ─── Segurança ──────────────────────────────────────────────
const codigo2fa = z.string({ error: 'Informe o código' }).trim().min(6, 'Código incompleto').max(20);
const senhaAtual = z.string({ error: 'Informe sua senha' }).min(1, 'Informe sua senha').max(128);
exports.login2fa = z.object({ etapa: z.string().min(20).max(1000), codigo: codigo2fa });
exports.confirmar2fa = z.object({ codigo: codigo2fa });
exports.desligar2fa = z.object({ senha: senhaAtual, codigo: codigo2fa });
exports.soSenha = z.object({ senha: senhaAtual });
exports.confirmarDono = z.object({ senha: senhaAtual, codigo: z.string().trim().max(20).optional() });
exports.excluirConta = z.object({
  senha: senhaAtual,
  codigo: z.string().trim().max(20).optional(),
  confirmacao: z.literal('EXCLUIR', { error: 'Digite EXCLUIR para confirmar' }),
});
const respostaWebauthn = z.object({ id: z.string().max(1500) }).passthrough();
exports.loginPasskey = z.object({ desafioId: z.string().uuid(), resposta: respostaWebauthn });
exports.registroPasskey = z.object({ desafioId: z.string().uuid(), resposta: respostaWebauthn,
  nome: z.string().trim().max(80).optional() });

exports.redefinirSenha = z.object({ token: z.string().min(20).max(200), senha: senhaForte });

exports.verificarEmail = z.object({ token: z.string({ error: 'Link inválido' }).regex(/^[a-f0-9]{64}$/, 'Link inválido') });

// Foto já reduzida no navegador (256×256). Só JPEG/PNG/WebP em base64: SVG fica de fora (pode ter script).
exports.foto = z.object({
  foto: z.string().max(200_000, 'A foto ficou grande demais. Tente outra imagem.')
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/, 'Envie uma imagem JPG, PNG ou WebP.'),
}).strict();

// Trocar o e-mail pede a senha (e o código, com a verificação em duas etapas ligada); trocar só o nome, não
exports.atualizarPerfil = z.object({ nome: nome.optional(), email: email.optional(),
  senha: z.string().max(128).optional(), codigo: z.string().trim().max(20).optional() })
  .refine((d) => d.nome || d.email, 'Nada para atualizar');

exports.trocarSenha = z.object({ atual: z.string().min(1, 'Informe a senha atual'), nova: senhaForte,
  sairDosOutros: z.boolean().optional() });

exports.preferencias = z.object({
  fontSize: z.union([z.literal(14), z.literal(15), z.literal(18), z.literal(21)]).optional(),
  theme: z.enum(['dark', 'light', 'contrast']).optional(),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  font: z.enum(['dm', 'atkinson', 'lexend']).optional(),
  readAloud: z.boolean().optional(),
  reduceMotion: z.boolean().optional(),
  underlineLinks: z.boolean().optional(),
  sounds: z.boolean().optional(),
  menuOrdem: z.array(z.string().regex(/^\/[a-z-]{0,30}$/, 'Aba inválida')).max(12).optional(),
}).strict();

const slug = z.string().trim().min(1).max(60).regex(/^[a-z0-9-]+$/, 'Item inválido');

/** Conta que o NeuraBot / a NeuraWave vai gerenciar (pedida na compra, sem chave de API). */
const ativacao = z.object({
  usuario: z.string({ error: 'Informe o nome de usuário da conta' }).trim()
    .transform((u) => u.replace(/^@+/, ''))
    .pipe(z.string().min(2, 'Nome de usuário muito curto').max(60, 'Nome de usuário muito longo')
      .regex(/^[\p{L}\p{N}._\- +()]+$/u, 'Use só letras, números, ponto, traço ou o telefone')),
  email: email,
  redes: z.array(z.enum(['whatsapp', 'telegram', 'instagram', 'tiktok'], { error: 'Rede inválida' }))
    .min(1, 'Escolha pelo menos uma rede').max(4),
});
exports.ativacao = ativacao;

exports.checkout = z.object({
  itens: z.array(z.discriminatedUnion('tipo', [
    z.object({ tipo: z.literal('plano'), slug, ciclo: z.enum(['mensal', 'anual']).default('mensal') }),
    z.object({ tipo: z.literal('produto'), slug, quantidade: z.number().int().min(1).max(20).default(1),
      ativacao: ativacao.optional() }),
  ])).min(1, 'O carrinho está vazio').max(10, 'Máximo de 10 itens por pedido'),
});

/**
 * Dados do formulário de pagamento do Mercado Pago (Payment Brick) dentro do site.
 * O cartão nunca passa por aqui: chega só o `token` gerado pelo Mercado Pago no navegador.
 * O valor NÃO é aceito do navegador: vem sempre do pedido no banco.
 */
const curto = (max) => z.string().trim().max(max);
exports.pagamento = z.object({
  payment_method_id: z.string({ error: 'Escolha a forma de pagamento' }).trim().min(1).max(40),
  token: curto(300).optional(),
  issuer_id: z.union([z.string().max(20), z.number().int()]).optional().nullable(),
  installments: z.number().int().min(1).max(24).optional(),
  payer: z.object({
    email: email,
    first_name: curto(80).optional(),
    last_name: curto(80).optional(),
    identification: z.object({ type: curto(10), number: curto(20) }).optional(),
    address: z.object({
      zip_code: curto(12), street_name: curto(120), street_number: z.union([curto(12), z.number()]),
      neighborhood: curto(80), city: curto(80), federal_unit: curto(4),
    }).partial().optional(),
  }),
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
  precoAnual: centavos.optional(),   // ignorado: o anual é calculado a partir do mensal
  recursos: recursos.default([]),
  destaque: z.boolean().default(false),
}).strict();
exports.planoEdicao = z.object({
  nome: textoCurto(80, 'Nome').optional(),
  descricao: descricao.optional(),
  precoMensal: centavos.optional(),
  precoAnual: centavos.optional(),   // ignorado: o anual é calculado a partir do mensal
  recursos: recursos.optional(),
  destaque: z.boolean().optional(),
}).strict().refine(algumCampo, 'Nada para atualizar');

exports.slugParam = z.object({ slug });

// ─── Configuração de cada produto no NeuraManager ───────────
// Cada seção é salva inteira (o frontend sempre manda a seção completa).
const hex = z.string().regex(/^#[0-9a-f]{6}$/i, 'Cor inválida');
exports.configProduto = z.object({
  config: z.object({
    notificacoes: z.object({
      email: z.boolean(), resumoSemanal: z.boolean(), alertas: z.boolean(),
    }).partial().strict(),
    personalizacao: z.object({
      apelido: z.string().trim().max(60), cor: hex, densidade: z.enum(['confortavel', 'compacta']),
      periodoMetricas: z.union([z.literal(7), z.literal(30), z.literal(90)]), abaInicial: z.string().max(30),
    }).partial().strict(),
    acessibilidade: z.object({
      textoMaior: z.boolean(), altoContraste: z.boolean(), reduzirAnimacoes: z.boolean(),
      leituraSimples: z.boolean(), descreverGraficos: z.boolean(),
    }).partial().strict(),
  }).partial().strict().optional(),
  ativacao: ativacao.optional(),
}).strict().refine((d) => d.config || d.ativacao, 'Nada para salvar');

// ─── Depoimento de cliente ──────────────────────────────────
exports.depoimento = z.object({
  nomeExibido: z.string({ error: 'Diga como seu nome deve aparecer' }).trim().min(2, 'Nome muito curto').max(60, 'Nome muito longo'),
  detalhe: z.string().trim().max(80, 'Use no máximo 80 caracteres').optional().transform((v) => v || undefined),
  nota: z.number({ error: 'Escolha uma nota' }).int().min(1, 'Escolha uma nota de 1 a 5').max(5, 'Escolha uma nota de 1 a 5'),
  texto: z.string({ error: 'Escreva seu depoimento' }).trim().min(20, 'Escreva pelo menos 20 caracteres').max(600, 'Use no máximo 600 caracteres'),
}).strict();

// ─── NeuraPartners: pedido de parceria (só empresas) ────────
const textoLongo = (min, max, campo) => z.string({ error: `${campo} é obrigatório` }).trim()
  .min(min, `${campo}: escreva um pouco mais`).max(max, `${campo}: texto muito longo`);
const opcional = (max) => z.string().trim().max(max).optional().transform((v) => v || undefined);

exports.parceria = z.object({
  nome,
  empresa: z.string({ error: 'Nome da empresa é obrigatório' }).trim().min(2, 'Nome da empresa muito curto').max(120),
  porte: z.enum(['mei', 'micro', 'pequena', 'media', 'grande'], { error: 'Escolha o porte da empresa' }),
  sobre: textoLongo(10, 1000, 'Sobre a empresa'),
  motivo: textoLongo(10, 1000, 'O que te levou a querer ser parceiro'),
  oferece: textoLongo(5, 1000, 'O que pretende oferecer'),
  recebe: textoLongo(5, 1000, 'O que pretende receber'),
  email,
  telefone: z.string({ error: 'Número de contato é obrigatório' }).trim()
    .regex(/^\+?[\d\s().-]{8,25}$/, 'Número de contato inválido'),
  redeSocial: opcional(300),
  maisSobre: opcional(3000),
  // Campo escondido do formulário: pessoas não preenchem, robôs sim
  website: z.string().max(0, 'Pedido inválido').optional(),
});

/** O que aparece do parceiro no site (painel da NF). `logo`: imagem nova, null para tirar, ausente para manter a atual. */
exports.destaqueParceiro = z.object({
  nome: z.string({ error: 'Diga o nome que vai aparecer' }).trim().min(2, 'Nome muito curto').max(80, 'Nome muito longo'),
  frase: z.string({ error: 'Escreva uma frase sobre a empresa' }).trim().min(10, 'Escreva uma frase um pouco maior').max(160, 'Use no máximo 160 caracteres'),
  site: z.string().trim().max(300).url('Link inválido').regex(/^https:\/\//i, 'O link precisa começar com https://').nullish(),
  logo: z.string().max(150_000, 'O logo ficou grande demais. Tente outra imagem.')
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/, 'Envie uma imagem JPG, PNG ou WebP.').nullish(),
  autorizado: z.boolean(),
  noAr: z.boolean(),
}).strict().refine((d) => !d.noAr || d.autorizado, { path: ['autorizado'], message: 'Só dá para mostrar com a autorização da empresa.' });
