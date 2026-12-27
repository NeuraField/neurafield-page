/** Percentual de desconto de primeira compra: o da conta (se logado) ou o da loja (visitante). 0 se não houver. */
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

/** O da loja fica guardado no navegador: o aviso aparece junto com os preços, sem empurrar a página depois. */
const CHAVE = 'nf.desconto.v1';
const guardado = () => { try { return Number(localStorage.getItem(CHAVE)) || 0; } catch { return 0; } };

export function useDesconto() {
  const { user, isDemo } = useAuth();
  const visitante = !user || isDemo;
  const [pct, setPct] = useState(() => (visitante ? guardado() : 0));
  useEffect(() => {
    let vivo = true;
    const busca = visitante
      ? api.pagamentos.config().then((c) => {
        const v = c.descontoPrimeiraCompra ?? 0;
        try { localStorage.setItem(CHAVE, String(v)); } catch { /* modo privado */ }
        return v;
      })
      : api.pedidos.desconto().then((r) => r.percentual);
    busca.then((v) => { if (vivo) setPct(v); }).catch(() => {});
    return () => { vivo = false; };
  }, [visitante, user?.id]);
  return pct;
}

/** Preço com o desconto aplicado do mesmo jeito que o servidor (desconto arredondado para baixo). */
export const aplicarDesconto = (centavos: number, pct: number) => centavos - Math.floor((centavos * pct) / 100);
