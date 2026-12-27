/**
 * Inicia uma compra: leva para a tela de checkout do site (/checkout).
 * Sem conta, leva antes para o login (ou cadastro) e depois volta direto para o checkout:
 * não dá para comprar sem estar logado.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { urlCheckout } from '../lib/pagamentos';
import type { CartItem } from '../lib/types';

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
