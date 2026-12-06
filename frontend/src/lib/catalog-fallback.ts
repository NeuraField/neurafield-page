/**
 * Catálogo exibido quando a API está fora do ar (ex.: site no GitHub Pages sem backend).
 * Espelha backend/src/db/migrations/002_seed_catalogo.sql — os preços reais vêm sempre da API.
 */
import type { Plan, Product } from './types';

export const PLANOS_FALLBACK: Plan[] = [
  { id: 'essencial', slug: 'essencial', nome: 'Essencial', descricao: 'Para começar a explorar a plataforma', precoMensal: 2990, precoAnual: 29900,
    recursos: ['Acesso ao NeuraHub e NeuraPlace', '1 produto ativo', 'Suporte por e-mail', 'Verificação em duas etapas'], destaque: false },
  { id: 'profissional', slug: 'profissional', nome: 'Profissional', descricao: 'Para quem usa a NeuraField todos os dias', precoMensal: 7990, precoAnual: 79900,
    recursos: ['Tudo do Essencial', 'Até 5 produtos ativos', 'API Keys e plugins', 'Suporte prioritário'], destaque: true },
  { id: 'empresarial', slug: 'empresarial', nome: 'Empresarial', descricao: 'Para equipes e operações maiores', precoMensal: 19990, precoAnual: 199900,
    recursos: ['Tudo do Profissional', 'Produtos ilimitados', 'Gestão de colaboradores', 'Atendimento dedicado'], destaque: false },
];

const desc = 'Descrição curta do produto em até duas linhas, destacando o principal benefício.';
const p = (n: number, categoria: Product['categoria'], preco: number, destaque = false): Product => ({
  id: `produto-0${n}`, slug: `produto-0${n}`, nome: `Produto 0${n}`, descricao: desc, categoria, preco, recorrencia: 'mensal', destaque,
});

export const PRODUTOS_FALLBACK: Product[] = [
  p(1, 'software', 4990, true), p(2, 'servico', 9990), p(3, 'software', 2990), p(4, 'pacote', 14990),
  p(5, 'integracao', 3990), p(6, 'software', 5990), p(7, 'servico', 12990), p(8, 'integracao', 4490),
];

export const PACOTES_FALLBACK: Product[] = [
  { id: 'pacote-creditos-api', slug: 'pacote-creditos-api', nome: 'Pacote de créditos de API', descricao: 'Chamadas extras de API para integrações com mais volume.', categoria: 'pacote', preco: 1990, recorrencia: 'unico', destaque: false },
  { id: 'pacote-armazenamento', slug: 'pacote-armazenamento', nome: 'Pacote de armazenamento', descricao: 'Mais espaço para arquivos e dados dos seus produtos.', categoria: 'pacote', preco: 1490, recorrencia: 'unico', destaque: false },
  { id: 'pacote-suporte', slug: 'pacote-suporte', nome: 'Pacote de suporte', descricao: 'Horas de atendimento técnico com a equipe NeuraField.', categoria: 'pacote', preco: 9990, recorrencia: 'unico', destaque: false },
];
