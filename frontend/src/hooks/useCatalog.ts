/** Carrega planos/produtos da API, com o catálogo local como reserva se a API estiver fora do ar. */
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { PACOTES_FALLBACK, PLANOS_FALLBACK, PRODUTOS_FALLBACK } from '../lib/catalog-fallback';
import type { Plan, Product } from '../lib/types';

function useLoad<T>(load: (s: AbortSignal) => Promise<T>, fallback: T) {
  const [data, setData] = useState<T | null>(null);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    load(ctrl.signal).then(setData).catch((e) => {
      if (e?.name === 'AbortError') return;
      setOffline(true);
      setData(fallback);
    });
    return () => ctrl.abort();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // setData permite que a tela de administração atualize a lista sem recarregar a página
  return { data, setData, loading: data === null, offline };
}

export const usePlans = () => useLoad<Plan[]>((s) => api.catalogo.planos(s).then((r) => r.planos), PLANOS_FALLBACK);
export const useProducts = () => useLoad<Product[]>((s) => api.catalogo.produtos(false, s).then((r) => r.produtos), PRODUTOS_FALLBACK);
export const usePackages = () => useLoad<Product[]>((s) => api.catalogo.produtos(true, s).then((r) => r.produtos), PACOTES_FALLBACK);
