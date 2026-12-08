/** Peças da loja usadas no NeuraPlace e em Planos: preço com desconto e o aviso de primeira compra. */
import { Sparkles } from 'lucide-react';
import { Reveal } from '../ui/Reveal';
import { useAuth } from '../../context/AuthContext';
import { money } from '../../lib/format';

/** Preço com o valor cheio riscado quando há desconto de primeira compra. */
export function Preco({ preco, final, sufixo }: { preco: number; final: number | null; sufixo?: string }) {
  return (
    <span className="prod-preco">
      {final !== null && <s className="prod-de">{money(preco)}</s>}
      {money(final ?? preco)}{sufixo && <small>{sufixo}</small>}
      {final !== null && sufixo && <small className="prod-depois">1ª cobrança · depois {money(preco)}{sufixo}</small>}
    </span>
  );
}

/** Faixa "X% de desconto na primeira compra" (some quando a conta já comprou). */
export function DescontoBanner({ pct }: { pct: number }) {
  const { user, isDemo } = useAuth();
  if (pct <= 0) return null;
  return (
    <Reveal className="loja-desconto">
      <Sparkles className="icon" aria-hidden />
      <p><b>{pct}% de desconto na primeira compra.</b> Vale para produtos, planos e pacotes, aplicado sozinho no pagamento.
        {!user || isDemo ? ' Crie sua conta para usar.' : ''}</p>
    </Reveal>
  );
}
