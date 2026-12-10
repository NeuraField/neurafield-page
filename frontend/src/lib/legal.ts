/**
 * Dados usados nos Termos de Uso e na Política de Privacidade.
 *
 * VERSAO: data da versão atual dos textos. Quando mudar algo importante nos textos, troque aqui E em
 * backend/src/config/env.js (TERMOS_VERSAO): cada conta guarda a versão que aceitou no cadastro.
 *
 * RESPONSAVEL: quem responde legalmente pela NeuraField (nome e CPF/CNPJ). Enquanto estiver vazio, os textos
 * mostram só "NeuraField". Preencha quando houver CNPJ ou quando decidir quem assina. O que ficar vazio não aparece.
 *
 * Os textos foram escritos a partir do que o sistema realmente faz (dados guardados, serviços usados).
 * Não substituem a revisão de um advogado: vale pedir uma antes de crescer.
 */
import { config } from './config';

export const LEGAL = {
  VERSAO: '2026-12-10',
  RESPONSAVEL: {
    nome: '',
    documento: '',
  },
  /** E-mail para pedidos sobre dados pessoais (LGPD). Usa o e-mail de suporte do site. */
  email: config.SUPPORT_EMAIL,
};

export const versaoBR = () => new Date(`${LEGAL.VERSAO}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
