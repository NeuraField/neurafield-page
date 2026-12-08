/**
 * Inicia uma compra: leva para a tela de checkout do site (/checkout).
 * Sem conta, leva antes para o login (ou cadastro) e depois volta direto para o checkout:
 * não dá para comprar sem estar logado.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { CartItem } from '../lib/types';

/** Endereço do checkout para um item do catálogo. */
export function urlCheckout(item: CartItem) {
  const q = item.tipo === 'plano'
    ? new URLSearchParams({ plano: item.slug, ciclo: item.ciclo })
    : new URLSearchParams({ produto: item.slug, ...(item.quantidade && item.quantidade > 1 ? { qtd: String(item.quantidade) } : {}) });
  return `/checkout?${q}`;
}

export function useCheckout() {
  const { user, isDemo } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [loadingKey, setLoadingKey] = useState<string | null>(null);

  function comprar(itens: CartItem[], key = itens.map((i) => i.slug).join('+')) {
    const destino = urlCheckout(itens[0]);
    if (!user || isDemo) {
      toast('Entre ou crie sua conta para comprar. Depois você volta direto para o pagamento.');
      navigate('/login', { state: { from: destino, compra: true } });
      return;
    }
    setLoadingKey(key);
    navigate(destino);
  }

  return { comprar, loadingKey };
}
