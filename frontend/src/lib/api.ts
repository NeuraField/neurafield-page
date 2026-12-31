/**
 * Cliente HTTP único para conversar com o backend.
 * Todas as telas usam `api.*` em vez de fetch direto: o token JWT vai automático
 * e os erros chegam como ApiError com a mensagem em português vinda da API.
 */
import { config } from './config';
import { lerOrigem } from './origem';
import type {
  AnaliseSheet, Aprendizados, Briefing, Canal, ConfigBot, ConfigWidget, Conversa, ConversaAberta, EnvioMidia, NovoPost, OpcoesConexao, OpcoesOrganizar, PlanoConteudo, PostAgendado,
  StatusEnvioMidia, CriadorTikTok,
  ProdutoNeura, RespostaChat, Desempenho, UsoIA, MetricasProduto,
} from './neuraflow';
import type {
  Ativacao, CartItem, ConfigProduto, Order, Pagamento, PagamentoConfig, Plan, PlanInput, Preferences, Product, ProductInput,
  ProdutoSettings, User, Cargo,
} from './types';
import type { AssinaturaConta, Pedido, Previa, Renovacao } from './pagamentos';
import type {
  Backup, Chamado, TipoChamado, DadosPlanilha, Despesa, Escopo, ListaFontes, ListaMemorias, ListaPlanilhas, Memoria, NeuraConfig, NovaFonte,
  PainelNF, Planilha, RecursosPlano, RespostaSuporte, ResumoSeguranca, TabelaPlanos, VersaoPlanilha, Fonte,
  Equipe, Parceria, PedidoParceria, NovoDestaque, ParceiroEmDestaque, Depoimento, DepoimentoModeracao, MeuDepoimento, NovoDepoimento, Aviso, FiltroClientes, PaginaClientes, Indicacoes, PainelComissoes,
} from './neura';

export class ApiError extends Error {
  constructor(message: string, public status: number, public campo?: string) { super(message); }
  /** true quando o backend não respondeu (fora do ar, sem internet, CORS...). */
  get offline() { return this.status === 0; }
}

let token: string | null = null;
let onUnauthorized: ((usado: string) => boolean) | null = null;

export const setToken = (t: string | null) => { token = t; };
/** Recebe o token que a API recusou; devolve true quando já há um mais novo da mesma conta e vale repetir a chamada. */
export const setUnauthorizedHandler = (fn: (usado: string) => boolean) => { onUnauthorized = fn; };

/**
 * No plano grátis do Render a API "dorme" após ~15 min sem uso e leva até ~1 min para acordar.
 * Chamadas que passam de LENTA_MS avisam os ouvintes (o aviso "Conectando ao servidor…").
 */
const LENTA_MS = 2500;
let lentas = 0;
const ouvintesLentidao = new Set<(lenta: boolean) => void>();
export const onLentidao = (fn: (lenta: boolean) => void) => { ouvintesLentidao.add(fn); return () => { ouvintesLentidao.delete(fn); }; };
const avisarLentidao = (delta: number) => {
  const antes = lentas > 0;
  lentas += delta;
  if (antes !== lentas > 0) ouvintesLentidao.forEach((fn) => fn(lentas > 0));
};

/** Acorda a API assim que o site abre, para ela já estar pronta quando a pessoa clicar em algo. */
export function acordarApi() {
  fetch(config.API_URL + '/health', { cache: 'no-store' }).catch(() => { /* sem rede: as telas tratam */ });
}

/** Faz a chamada e trata erros. Aceita JSON ou FormData (upload de arquivo). */
async function enviar(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<Response> {
  let marcouLenta = false;
  const timer = setTimeout(() => { marcouLenta = true; avisarLentidao(1); }, LENTA_MS);
  try {
    return await enviarAgora(method, path, body, signal);
  } finally {
    clearTimeout(timer);
    if (marcouLenta) avisarLentidao(-1);
  }
}

async function enviarAgora(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<Response> {
  const form = body instanceof FormData;
  const usado = token;
  let res: Response;
  try {
    res = await fetch(config.API_URL + path, {
      method,
      signal,
      headers: {
        ...(form || body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(usado ? { Authorization: `Bearer ${usado}` } : {}),
      },
      body: body === undefined ? undefined : form ? (body as FormData) : JSON.stringify(body),
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError('Não foi possível conectar ao servidor. Verifique sua internet ou tente em instantes.', 0);
  }
  if (!res.ok) {
    let data: any = {};
    try { data = await res.json(); } catch { /* resposta sem corpo */ }
    if (res.status === 401 && usado && onUnauthorized?.(usado)) return enviarAgora(method, path, body, signal);
    throw new ApiError(data.erro || 'Erro de comunicação com o servidor.', res.status, data.campo);
  }
  return res;
}

async function request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const res = await enviar(method, path, body, signal);
  try { return (await res.json()) as T; } catch { return {} as T; }
}

/** Baixa um arquivo gerado pela API (ex.: relatório .xlsx da NeuraSheet). Sem corpo = GET. */
async function baixar(path: string, body?: FormData): Promise<{ blob: Blob; nome: string }> {
  const res = await enviar(body ? 'POST' : 'GET', path, body);
  const nome = /filename="?([^"]+)"?/.exec(res.headers.get('content-disposition') || '')?.[1] || 'arquivo';
  return { blob: await res.blob(), nome };
}

type Sessao = { token: string; usuario: User };
/** Login com 2FA ligado: a senha só libera a segunda etapa. */
export type RespostaLogin = Sessao | { precisa2fa: true; etapa: string };

export const api = {
  health: () => request<{ status: 'online' | 'iniciando' | 'sem_banco' }>('GET', '/health'),

  auth: {
    login: (email: string, senha: string) => request<RespostaLogin>('POST', '/auth/login', { email, senha }),
    login2fa: (etapa: string, codigo: string) => request<Sessao>('POST', '/auth/login/2fa', { etapa, codigo }),
    passkeyOpcoes: () => request<{ desafioId: string; opcoes: any }>('POST', '/auth/passkey/opcoes'),
    passkey: (desafioId: string, resposta: unknown) => request<Sessao>('POST', '/auth/passkey', { desafioId, resposta }),
    // Só chega aqui com a caixa "Li e aceito os Termos e a Política de Privacidade" marcada (o formulário exige)
    cadastro: (nome: string, email: string, senha: string) => request<Sessao>('POST', '/auth/cadastro',
      { nome, email, senha, aceiteTermos: true, origem: lerOrigem() }),
    verificarEmail: (tokenEmail: string) => request<{ mensagem: string }>('POST', '/auth/verificar-email', { token: tokenEmail }),
    recuperar: (email: string) => request<{ mensagem: string }>('POST', '/auth/recuperar-senha', { email }),
    redefinir: (tokenReset: string, senha: string) => request<{ mensagem: string }>('POST', '/auth/redefinir-senha', { token: tokenReset, senha }),
  },

  depoimentos: {
    lista: () => request<Depoimento[]>('GET', '/depoimentos'),
    meu: () => request<{ depoimento: MeuDepoimento | null }>('GET', '/depoimentos/meu'),
    salvar: (d: NovoDepoimento) => request<{ depoimento: MeuDepoimento; mensagem: string }>('PUT', '/depoimentos/meu', d),
    apagar: () => request<{ removido: boolean }>('DELETE', '/depoimentos/meu'),
  },
  parceiros: {
    lista: () => request<ParceiroEmDestaque[]>('GET', '/parceiros'),
    solicitar: (d: PedidoParceria) => request<{ mensagem: string }>('POST', '/parceiros/solicitacoes', d),
  },
  /** Link de indicação e comissão de quem está logado. */
  indicacoes: {
    minhas: () => request<Indicacoes>('GET', '/indicacoes'),
    criarLink: () => request<Indicacoes>('POST', '/indicacoes'),
  },

  usuario: {
    /** O token novo só vem quando o atual tem mais de 1 dia. */
    perfil: () => request<{ usuario: User; token?: string }>('GET', '/usuarios/perfil'),
    comecarTeste: () => request<{ usuario: User }>('POST', '/usuarios/teste-gratis'),
    reenviarConfirmacao: () => request<{ mensagem: string }>('POST', '/usuarios/verificar-email/reenviar'),
    excluirConta: (d: { senha: string; codigo?: string; confirmacao: string }) => request<{ mensagem: string }>('DELETE', '/usuarios/conta', d),
    salvarFoto: (foto: string) => request<{ usuario: User }>('PUT', '/usuarios/foto', { foto }),
    removerFoto: () => request<{ usuario: User }>('DELETE', '/usuarios/foto'),
    /** Trocar o e-mail pede a senha (e o código, com a verificação em duas etapas ligada). */
    atualizar: (d: { nome?: string; email?: string; senha?: string; codigo?: string }) => request<{ usuario: User }>('PATCH', '/usuarios/perfil', d),
    trocarSenha: (atual: string, nova: string, sairDosOutros = true) =>
      request<{ mensagem: string; token?: string }>('PUT', '/usuarios/senha', { atual, nova, sairDosOutros }),
    preferencias: (p: Partial<Preferences>) => request<{ preferencias: Partial<Preferences> }>('PUT', '/usuarios/preferencias', p),
  },

  catalogo: {
    planos: (signal?: AbortSignal) => request<{ planos: Plan[] }>('GET', '/planos', undefined, signal),
    produtos: (avulsos: boolean, signal?: AbortSignal) =>
      request<{ produtos: Product[] }>('GET', `/produtos?avulsos=${avulsos}`, undefined, signal),
    produto: (slug: string) => request<{ produto: Product }>('GET', `/produtos/${encodeURIComponent(slug)}`),
    /** O que cada plano libera (créditos de IA, memória, prompts, planilhas...). */
    recursos: () => request<TabelaPlanos>('GET', '/planos/recursos'),
  },

  seguranca: {
    resumo: () => request<ResumoSeguranca>('GET', '/seguranca'),
    iniciar2fa: (senha: string) => request<{ segredo: string; url: string }>('POST', '/seguranca/2fa/iniciar', { senha }),
    /** Sai dos outros aparelhos: o token novo é o deste. */
    confirmar2fa: (codigo: string) => request<{ codigos: string[]; token: string }>('POST', '/seguranca/2fa/confirmar', { codigo }),
    desligar2fa: (senha: string, codigo: string) => request<{ mensagem: string }>('POST', '/seguranca/2fa/desligar', { senha, codigo }),
    novosCodigos: (senha: string) => request<{ codigos: string[] }>('POST', '/seguranca/codigos-recuperacao', { senha }),
    passkeyOpcoes: (senha: string, codigo?: string) =>
      request<{ desafioId: string; opcoes: any }>('POST', '/seguranca/passkeys/opcoes', { senha, codigo }),
    criarPasskey: (desafioId: string, resposta: unknown, nome: string) =>
      request<ResumoSeguranca['passkeys']>('POST', '/seguranca/passkeys', { desafioId, resposta, nome }),
    removerPasskey: (id: string) => request<{ removida: boolean }>('DELETE', `/seguranca/passkeys/${id}`),
    sairDeTodos: () => request<{ token: string }>('POST', '/seguranca/sessoes/sair-de-todos'),
    exportar: () => baixar('/seguranca/exportar-dados'),
    backups: () => request<{ dias: number; itens: Backup[] }>('GET', '/seguranca/backups'),
    criarBackup: () => request<Backup>('POST', '/seguranca/backups'),
    baixarBackup: (id: string) => baixar(`/seguranca/backups/${id}`),
    apagarBackup: (id: string) => request<{ removido: boolean }>('DELETE', `/seguranca/backups/${id}`),
  },

  /** Avisos do sino (alguém pediu atendente, post com erro, créditos acabando). */
  notificacoes: {
    listar: () => request<{ itens: Aviso[]; naoLidas: number }>('GET', '/notificacoes'),
    marcarLidas: () => request<{ ok: boolean }>('POST', '/notificacoes/lidas'),
  },

  suporte: {
    mensagem: (d: { mensagem: string; conversaId: string; email?: string }) => request<RespostaSuporte>('POST', '/suporte/mensagem', d),
    chamado: (d: { tipo?: TipoChamado; conversaId: string; email?: string; mensagem: string }) =>
      request<{ chamado: string; mensagem: string }>('POST', '/suporte/chamado', d),
  },

  /** Painel interno da NF (administradores). */
  painel: {
    resumo: (meses = 12) => request<PainelNF>('GET', `/nf-painel?meses=${meses}`),
    clientes: (d: { busca: string; filtro: FiltroClientes; pagina: number }) =>
      request<PaginaClientes>('GET', `/nf-painel/clientes?busca=${encodeURIComponent(d.busca)}&filtro=${d.filtro}&pagina=${d.pagina}`),
    despesas: () => request<Despesa[]>('GET', '/nf-painel/despesas'),
    criarDespesa: (d: Omit<Despesa, 'id'>) => request<{ id: string }>('POST', '/nf-painel/despesas', d),
    apagarDespesa: (id: string) => request<{ removida: boolean }>('DELETE', `/nf-painel/despesas/${id}`),
    chamados: () => request<Chamado[]>('GET', '/nf-painel/suporte'),
    statusChamado: (id: string, status: Chamado['status']) => request<{ ok: boolean }>('PATCH', `/nf-painel/suporte/${id}`, { status }),
    parcerias: () => request<Parceria[]>('GET', '/nf-painel/parceiros'),
    statusParceria: (id: string, status: Parceria['status']) => request<{ ok: boolean }>('PATCH', `/nf-painel/parceiros/${id}`, { status }),
    destaqueParceria: (id: string, d: NovoDestaque) => request<Parceria>('PUT', `/nf-painel/parceiros/${id}/destaque`, d),
    depoimentos: () => request<DepoimentoModeracao[]>('GET', '/nf-painel/depoimentos'),
    statusDepoimento: (id: string, status: DepoimentoModeracao['status']) => request<{ ok: boolean }>('PATCH', `/nf-painel/depoimentos/${id}`, { status }),
    comissoes: () => request<PainelComissoes>('GET', '/nf-painel/comissoes'),
    marcarComissoes: (ids: string[], paga: boolean) => request<{ ok: boolean }>('PATCH', '/nf-painel/comissoes', { ids, paga }),
    percentualComissao: (id: string, percentual: number) => request<{ ok: boolean }>('PUT', `/nf-painel/comissoes/pessoas/${id}`, { percentual }),
    equipe: () => request<Equipe>('GET', '/nf-painel/equipe'),
    darCargo: (email: string, cargo: Cargo) => request<{ ok: boolean }>('PUT', '/nf-painel/equipe', { email, cargo }),
    tirarCargo: (id: string) => request<{ ok: boolean }>('DELETE', `/nf-painel/equipe/${id}`),
  },

  /** Só para administradores (e-mails em ADMIN_EMAILS no backend). */
  admin: {
    criarProduto: (d: ProductInput) => request<{ produto: Product }>('POST', '/produtos', d),
    editarProduto: (slug: string, d: Partial<ProductInput>) => request<{ produto: Product }>('PATCH', `/produtos/${slug}`, d),
    excluirProduto: (slug: string) => request<void>('DELETE', `/produtos/${slug}`),
    criarPlano: (d: PlanInput) => request<{ plano: Plan }>('POST', '/planos', d),
    editarPlano: (slug: string, d: Partial<PlanInput>) => request<{ plano: Plan }>('PATCH', `/planos/${slug}`, d),
    excluirPlano: (slug: string) => request<void>('DELETE', `/planos/${slug}`),
  },

  pedidos: {
    /** Valores e o que a compra muda na conta, antes de criar o pedido. */
    previa: (itens: CartItem[], renovacao: Renovacao) => request<Previa>('POST', '/pedidos/previa', { itens, renovacao }),
    checkout: (itens: CartItem[], renovacao: Renovacao = 'automatica') =>
      request<{ pedido: Pedido; checkoutUrl: string }>('POST', '/pedidos/checkout', { itens, renovacao }),
    listar: () => request<{ pedidos: Pedido[] }>('GET', '/pedidos'),
    detalhe: (id: string, paymentId?: string | null) =>
      request<{ pedido: Pedido }>('GET', `/pedidos/${id}${paymentId ? `?payment_id=${encodeURIComponent(paymentId)}` : ''}`),
    /** Dados do formulário do Mercado Pago (o cartão vira um token no navegador; o número nunca chega aqui). */
    pagar: (id: string, dados: unknown) => request<{ pedido: Pedido; pagamento: Pagamento }>('POST', `/pedidos/${id}/pagar`, dados),
    /** Só em teste (PAGAMENTO_SIMULADO=true no backend). */
    simular: (id: string) => request<{ pedido: Order }>('POST', `/pedidos/${id}/simular`),
    /** % de desconto de primeira compra que a conta ainda tem (0 se já comprou). */
    desconto: () => request<{ percentual: number }>('GET', '/pedidos/desconto'),
    assinaturas: () => request<{ assinaturas: AssinaturaConta[] }>('GET', '/pedidos/assinaturas'),
    /** null = a 1ª cobrança nunca passou, então a assinatura some da lista. */
    cancelarAssinatura: (id: string) => request<{ assinatura: AssinaturaConta | null }>('POST', `/pedidos/assinaturas/${id}/cancelar`),
    /** Desistência nos 7 primeiros dias: para as cobranças e pede o reembolso à equipe. */
    desistir: (id: string, motivo: string) => request<{ pedido: Pedido }>('POST', `/pedidos/${id}/desistir`, { ...(motivo ? { motivo } : {}) }),
  },

  pagamentos: {
    config: () => request<PagamentoConfig>('GET', '/pagamentos/config'),
  },

  manager: {
    resumo: () => request<{
      plano: { slug: string; expiraEm: string | null };
      estatisticas: { produtosAtivos: number; pedidos: number };
      produtos: { slug: string; nome: string; categoria: string; status: string; expiraEm: string | null; desde: string;
        ativacao: Ativacao | null }[];
      atividade: { pedidoId: string; status: string; total: number; data: string }[];
    }>('GET', '/manager/resumo'),
    config: (slug: string) => request<ProdutoSettings>('GET', `/manager/produtos/${slug}/config`),
    salvarConfig: (slug: string, d: { config?: ConfigProduto; ativacao?: Ativacao }) =>
      request<ProdutoSettings>('PATCH', `/manager/produtos/${slug}/config`, d),
  },

  /** Produtos NeuraFlow. O backend do site confere a compra e repassa para a neura-api. */
  neuraflow: {
    status: () => request<{ status: string; ia: 'conectada' | 'demonstracao'; modelo: string }>('GET', '/neuraflow/status'),
    uso: () => request<UsoIA>('GET', '/neuraflow/uso'),
    metricas: (p: ProdutoNeura, dias = 30) => request<MetricasProduto>('GET', `/neuraflow/metricas/${p}?dias=${dias}`),
    bot: {
      config: () => request<ConfigBot>('GET', '/neuraflow/bot/config'),
      salvar: (c: ConfigBot) => request<ConfigBot>('PUT', '/neuraflow/bot/config', c),
      chat: (mensagem: string, conversa_id?: string) => request<RespostaChat>('POST', '/neuraflow/bot/chat', { mensagem, conversa_id }),
      conversas: () => request<Conversa[]>('GET', '/neuraflow/bot/conversas'),
      conversa: (id: string) => request<ConversaAberta>('GET', `/neuraflow/bot/conversas/${encodeURIComponent(id)}`),
      responderConversa: (id: string, mensagem: string) =>
        request<ConversaAberta>('POST', `/neuraflow/bot/conversas/${encodeURIComponent(id)}/responder`, { mensagem }),
      resolverConversa: (id: string) => request<ConversaAberta>('POST', `/neuraflow/bot/conversas/${encodeURIComponent(id)}/resolver`),
      widget: () => request<ConfigWidget>('GET', '/neuraflow/bot/widget'),
      salvarWidget: (w: Omit<ConfigWidget, 'chave'>) => request<ConfigWidget>('PUT', '/neuraflow/bot/widget', w),
      novaChaveWidget: () => request<ConfigWidget>('POST', '/neuraflow/bot/widget/nova-chave'),
      conectarTelegram: (tokenBot: string) => request<Canal>('POST', '/neuraflow/bot/canais/telegram', { token: tokenBot }),
    },
    conectar: {
      opcoes: () => request<OpcoesConexao>('GET', '/neuraflow/conectar/opcoes'),
      iniciar: (rede: 'instagram' | 'tiktok') => request<{ url: string }>('POST', `/neuraflow/conectar/${rede}/iniciar`),
      /** Volta do Instagram/TikTok: liga a conta autorizada (só para quem começou a conexão). */
      confirmar: (codigo: string) => request<Canal>('POST', '/neuraflow/conectar/confirmar', { codigo }),
      whatsapp: (d: { code: string; phone_number_id: string; waba_id: string }) => request<Canal>('POST', '/neuraflow/conectar/whatsapp', d),
    },
    canais: {
      listar: () => request<Canal[]>('GET', '/neuraflow/canais'),
      remover: (id: string) => request<{ removido: boolean }>('DELETE', `/neuraflow/canais/${id}`),
    },
    preferencias: {
      ler: <T extends object>(p: ProdutoNeura) => request<Partial<T>>('GET', `/neuraflow/preferencias/${p}`),
      salvar: <T extends object>(p: ProdutoNeura, d: T) => request<T>('PUT', `/neuraflow/preferencias/${p}`, d),
    },
    neura: {
      config: () => request<NeuraConfig>('GET', '/neuraflow/neura/config'),
      salvarPrompt: (escopo: Escopo, prompt: string) => request<NeuraConfig>('PUT', `/neuraflow/neura/prompts/${escopo}`, { prompt }),
      opcoes: (o: Partial<NeuraConfig['opcoes']>) => request<NeuraConfig>('PATCH', '/neuraflow/neura/opcoes', o),
      memorias: (produto?: Escopo, busca = '') => request<ListaMemorias>('GET',
        `/neuraflow/neura/memorias?${new URLSearchParams({ ...(produto ? { produto } : {}), ...(busca ? { busca } : {}) })}`),
      lembrar: (texto: string, produto: Escopo) => request<Memoria>('POST', '/neuraflow/neura/memorias', { texto, produto }),
      esquecer: (id: number) => request<{ removida: boolean }>('DELETE', `/neuraflow/neura/memorias/${id}`),
      limpar: (produto?: Escopo) => request<{ removidas: number }>('DELETE', `/neuraflow/neura/memorias${produto ? `?produto=${produto}` : ''}`),
      recursos: () => request<RecursosPlano>('GET', '/neuraflow/neura/recursos'),
    },
    sheet: {
      analisar: (f: FormData) => request<AnaliseSheet>('POST', '/neuraflow/sheet/analisar', f),
      relatorio: (f: FormData) => baixar('/neuraflow/sheet/relatorio', f),
      planilhas: () => request<ListaPlanilhas>('GET', '/neuraflow/sheet/planilhas'),
      subir: (f: FormData) => request<Planilha>('POST', '/neuraflow/sheet/planilhas', f),
      nova: (nome: string) => request<Planilha>('POST', '/neuraflow/sheet/planilhas/nova', { nome }),
      criarComIa: (pedido: string) => request<Planilha>('POST', '/neuraflow/sheet/planilhas/criar-com-ia', { pedido }),
      abrir: (id: string) => request<Planilha>('GET', `/neuraflow/sheet/planilhas/${id}`),
      salvar: (id: string, d: Partial<DadosPlanilha> & { nome?: string; versao?: number }) => request<Planilha>('PUT', `/neuraflow/sheet/planilhas/${id}`, d),
      apagar: (id: string) => request<{ removida: boolean }>('DELETE', `/neuraflow/sheet/planilhas/${id}`),
      versoes: (id: string) => request<VersaoPlanilha[]>('GET', `/neuraflow/sheet/planilhas/${id}/versoes`),
      restaurar: (id: string, versao: number) => request<Planilha>('POST', `/neuraflow/sheet/planilhas/${id}/versoes/${versao}/restaurar`),
      baixar: (id: string, formato: 'xlsx' | 'csv') => baixar(`/neuraflow/sheet/planilhas/${id}/baixar?formato=${formato}`),
      relatorioGuardada: (id: string, o: OpcoesOrganizar) => baixar(`/neuraflow/sheet/planilhas/${id}/relatorio?${new URLSearchParams(
        Object.entries(o).map(([k, v]) => [k, String(v)]))}`),
      alterarComIa: (id: string, pedido: string) => request<Planilha>('POST', `/neuraflow/sheet/planilhas/${id}/alterar-com-ia`, { pedido }),
      organizar: (id: string, o: OpcoesOrganizar) => request<Planilha>('POST', `/neuraflow/sheet/planilhas/${id}/organizar`, o),
      analisarGuardada: (id: string, f: FormData) => request<AnaliseSheet>('POST', `/neuraflow/sheet/planilhas/${id}/analisar`, f),
      fontes: () => request<ListaFontes>('GET', '/neuraflow/sheet/fontes'),
      criarFonte: (d: NovaFonte) => request<Fonte>('POST', '/neuraflow/sheet/fontes', d),
      apagarFonte: (id: string) => request<{ removida: boolean }>('DELETE', `/neuraflow/sheet/fontes/${id}`),
      buscarFonte: (id: string) => request<{ linhas_recebidas: number; planilha: Planilha }>('POST', `/neuraflow/sheet/fontes/${id}/buscar`),
    },
    wave: {
      plano: (b: Briefing) => request<PlanoConteudo>('POST', '/neuraflow/wave/plano', b),
      criadorTikTok: () => request<CriadorTikTok>('GET', '/neuraflow/wave/tiktok/criador'),
      statusMidia: () => request<StatusEnvioMidia>('GET', '/neuraflow/wave/midia'),
      pedirEnvio: (tipo: string, tamanho: number) => request<EnvioMidia>('POST', '/neuraflow/wave/midia', { tipo, tamanho }),
      agendar: (p: NovoPost) => request<PostAgendado>('POST', '/neuraflow/wave/posts', p),
      posts: () => request<PostAgendado[]>('GET', '/neuraflow/wave/posts'),
      reagendar: (id: string, agendadoPara: string) =>
        request<PostAgendado>('POST', `/neuraflow/wave/posts/${id}/reagendar`, { agendado_para: agendadoPara }),
      cancelar: (id: string) => request<{ status: string }>('DELETE', `/neuraflow/wave/posts/${id}`),
      desempenho: () => request<Desempenho>('GET', '/neuraflow/wave/desempenho'),
      atualizarDesempenho: () => request<Desempenho>('POST', '/neuraflow/wave/desempenho/atualizar'),
      analisar: () => request<Aprendizados>('POST', '/neuraflow/wave/desempenho/analisar'),
      comentarios: (id: string, abertos: boolean) =>
        request<{ comentarios: string }>('POST', `/neuraflow/wave/posts/${id}/comentarios`, { abertos }),
    },
  },
};
