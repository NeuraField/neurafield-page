/** Inicia uma compra: cria o pedido no backend e leva o usuário ao Mercado Pago. */
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';
import type { CartItem } from '../lib/types';

export function useCheckout() {
  const { user, isDemo } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [loadingKey, setLoadingKey] = useState<string | null>(null);

  async function comprar(itens: CartItem[], key = itens.map((i) => i.slug).join('+')) {
    if (!user || isDemo) {
      toast('Entre na sua conta para concluir a compra.');
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    setLoadingKey(key);
    try {
      const { checkoutUrl } = await api.pedidos.checkout(itens);
      toast('Redirecionando para o pagamento seguro do Mercado Pago...', 'success');
      window.location.assign(checkoutUrl);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Não foi possível iniciar a compra.', 'error');
      setLoadingKey(null);
    }
  }

  return { comprar, loadingKey };
}
