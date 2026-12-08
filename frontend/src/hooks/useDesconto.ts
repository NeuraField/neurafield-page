/** Percentual de desconto de primeira compra: o da conta (se logado) ou o da loja (visitante). 0 se não houver. */
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export function useDesconto() {
  const { user, isDemo } = useAuth();
  const [pct, setPct] = useState(0);
  useEffect(() => {
    let vivo = true;
    const busca = user && !isDemo
      ? api.pedidos.desconto().then((r) => r.percentual)
      : api.pagamentos.config().then((c) => c.descontoPrimeiraCompra ?? 0);
    busca.then((v) => { if (vivo) setPct(v); }).catch(() => {});
    return () => { vivo = false; };
  }, [user, isDemo]);
  return pct;
}

/** Preço com o desconto aplicado do mesmo jeito que o servidor (desconto arredondado para baixo). */
export const aplicarDesconto = (centavos: number, pct: number) => centavos - Math.floor((centavos * pct) / 100);
