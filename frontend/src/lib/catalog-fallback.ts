/**
 * Catálogo exibido quando a API está fora do ar (ex.: site no GitHub Pages sem backend).
 * Espelha o catálogo depois das migrations 001 a 021; os preços reais vêm sempre da API.
 */
import type { Plan, Product } from './types';

export const PLANOS_FALLBACK: Plan[] = [
  { id: 'essencial', slug: 'essencial', nome: 'Essencial', descricao: 'Os três produtos com limites para começar.', precoMensal: 5990, precoAnual: 59660,
    recursos: ['NeuraBot, NeuraSheet e NeuraWave', '2.200 créditos de IA por mês', 'Memória de cada produto (30 dias)', 'Prompt global e por produto',
      '15 planilhas e 1 fonte de dados', '1 canal no NeuraBot e 30 posts por mês para o Instagram', 'Backups por 7 dias'], destaque: false },
  { id: 'core', slug: 'core', nome: 'Core', descricao: 'Limites maiores, e o que um produto aprende sobre o seu negócio os outros também usam.', precoMensal: 11990, precoAnual: 119420,
    recursos: ['Tudo do Essencial', '8.000 créditos de IA por mês', 'Memória integrada entre as IAs, sem prazo', 'Prompts maiores',
      '200 planilhas, 10 fontes e busca automática', '4 canais no NeuraBot e 200 posts por mês para Instagram e TikTok', 'NeuraWave aprende com os resultados (em breve)',
      'Backups por 30 dias'], destaque: true },
];

const p = (slug: string, nome: string, descricao: string, preco: number): Product => ({
  id: slug, slug, nome, descricao, categoria: 'software', preco, recorrencia: 'mensal', destaque: true,
});

export const PRODUTOS_FALLBACK: Product[] = [
  p('neurabot', 'NeuraBot', 'Atendente com IA no seu site e no Telegram: responde clientes 24 h e chama você quando precisa.', 4990),
  p('neurasheet', 'NeuraSheet', 'Envie sua planilha e receba análise, dados organizados e um relatório pronto em Excel.', 1990),
  p('neurawave', 'NeuraWave', 'Ideias, legendas e hashtags prontas para o seu Instagram, num calendário de posts. No plano Core, também para o TikTok.', 2490),
];

/** A loja não tem pacote avulso no momento (a migration 013 tirou os antigos). */
export const PACOTES_FALLBACK: Product[] = [];
