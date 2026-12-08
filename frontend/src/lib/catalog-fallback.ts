/**
 * Catálogo exibido quando a API está fora do ar (ex.: site no GitHub Pages sem backend).
 * Espelha backend/src/db/migrations/002, 003 e 005 — os preços reais vêm sempre da API.
 */
import type { Plan, Product } from './types';

export const PLANOS_FALLBACK: Plan[] = [
  { id: 'essencial', slug: 'essencial', nome: 'Essencial', descricao: 'Os três produtos da NeuraFlow com limites para começar.', precoMensal: 9990, precoAnual: 99900,
    recursos: ['NeuraBot, NeuraSheet e NeuraWave', '2.200 créditos de IA por mês', 'Memória de cada produto (30 dias)', 'Prompt global e por produto',
      '15 planilhas e 1 fonte de dados', '1 canal no NeuraBot e 30 posts/mês', 'Backups por 7 dias'], destaque: false },
  { id: 'core', slug: 'core', nome: 'Core', descricao: 'Mais limite, memória integrada entre as IAs e automações.', precoMensal: 29990, precoAnual: 299900,
    recursos: ['Tudo do Essencial', '8.000 créditos de IA por mês', 'Memória integrada entre as IAs, sem prazo', 'Prompts maiores',
      '200 planilhas, 10 fontes e busca automática', '4 canais no NeuraBot e 200 posts/mês', 'NeuraWave aprende com os resultados',
      'Backups por 30 dias e suporte prioritário'], destaque: true },
];

const p = (slug: string, nome: string, descricao: string, preco: number): Product => ({
  id: slug, slug, nome, descricao, categoria: 'software', preco, recorrencia: 'mensal', destaque: true,
});

export const PRODUTOS_FALLBACK: Product[] = [
  p('neurabot', 'NeuraBot', 'Atendente com IA no WhatsApp e no Telegram: responde clientes 24 h e chama você quando precisa.', 5990),
  p('neurasheet', 'NeuraSheet', 'Envie sua planilha e receba análise, dados organizados e um relatório pronto em Excel.', 2990),
  p('neurawave', 'NeuraWave', 'Posts prontos para Instagram e TikTok, com legenda, hashtags e agendamento automático.', 3990),
];

export const PACOTES_FALLBACK: Product[] = [
  { id: 'pacote-creditos-api', slug: 'pacote-creditos-api', nome: 'Pacote de créditos de API', descricao: 'Chamadas extras de API para integrações com mais volume.', categoria: 'pacote', preco: 1990, recorrencia: 'unico', destaque: false },
  { id: 'pacote-armazenamento', slug: 'pacote-armazenamento', nome: 'Pacote de armazenamento', descricao: 'Mais espaço para arquivos e dados dos seus produtos.', categoria: 'pacote', preco: 1490, recorrencia: 'unico', destaque: false },
  { id: 'pacote-suporte', slug: 'pacote-suporte', nome: 'Pacote de suporte', descricao: 'Horas de atendimento técnico com a equipe NeuraField.', categoria: 'pacote', preco: 9990, recorrencia: 'unico', destaque: false },
];
