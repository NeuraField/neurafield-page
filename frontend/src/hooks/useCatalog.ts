/**
 * Planos e produtos. Os preços aparecem na hora: primeiro a última resposta guardada neste navegador (ou o catálogo
 * que vai junto com o site) e, assim que a API responde, os atuais. Quem cobra é sempre o servidor, no checkout.
 */
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { PACOTES_FALLBACK, PLANOS_FALLBACK, PRODUTOS_FALLBACK } from '../lib/catalog-fallback';
import type { Plan, Product } from '../lib/types';

/** Depois disso a loja avisa que o servidor não respondeu (a API grátis leva até 1 min para acordar). */
const LIMITE_MS = 20_000;

function guardado<T>(chave: string, reserva: T): T {
  try { return (JSON.parse(localStorage.getItem(chave) || 'null') as T | null) ?? reserva; } catch { return reserva; }
}

function useLoad<T>(nome: string, load: (s: AbortSignal) => Promise<T>, reserva: T) {
  const chave = `nf.catalogo.v1.${nome}`;
  const [data, setData] = useState<T | null>(() => guardado(chave, reserva));
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    const lento = setTimeout(() => setOffline(true), LIMITE_MS);
    load(ctrl.signal).then((r) => {
      setData(r); setOffline(false);
      try { localStorage.setItem(chave, JSON.stringify(r)); } catch { /* modo privado */ }
    }).catch((e) => { if (e?.name !== 'AbortError') setOffline(true); }).finally(() => clearTimeout(lento));
    return () => { clearTimeout(lento); ctrl.abort(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // setData permite que a tela de administração atualize a lista sem recarregar a página
  return { data, setData, loading: data === null, offline };
}

export const usePlans = () => useLoad<Plan[]>('planos', (s) => api.catalogo.planos(s).then((r) => r.planos), PLANOS_FALLBACK);
export const useProducts = () => useLoad<Product[]>('produtos', (s) => api.catalogo.produtos(false, s).then((r) => r.produtos), PRODUTOS_FALLBACK);
export const usePackages = () => useLoad<Product[]>('pacotes', (s) => api.catalogo.produtos(true, s).then((r) => r.produtos), PACOTES_FALLBACK);
