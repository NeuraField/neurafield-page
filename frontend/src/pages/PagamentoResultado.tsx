/**
 * Volta do Mercado Pago: /pagamento/sucesso | pendente | falha
 * O Mercado Pago manda ?payment_id=...&external_reference=<id do pedido>.
 * O status mostrado é sempre o do nosso backend (que confere o pagamento na API do Mercado Pago).
 */
import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { CircleCheck, CircleX, Clock, Loader2 } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useSound } from '../context/SoundContext';
import { api } from '../lib/api';
import { money } from '../lib/format';
import type { Order } from '../lib/types';

export default function PagamentoResultado() {
  const { resultado } = useParams();
  const [params] = useSearchParams();
  const pedidoId = params.get('external_reference');
  const paymentId = params.get('payment_id') || params.get('collection_id');
  const { refresh } = useAuth();
  const { play } = useSound();
  const [pedido, setPedido] = useState<Order | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (!pedidoId) return;
    let tentativas = 0;
    let timer: ReturnType<typeof setTimeout>;
    const consultar = async () => {
      try {
        const { pedido: p } = await api.pedidos.detalhe(pedidoId, paymentId);
        setPedido(p);
        if (p.status === 'pago') { await refresh(); play('submit'); return; }
        // Pagamento ainda processando (ex.: Pix): consulta de novo algumas vezes
        if ((p.status === 'pendente' || p.status === 'em_analise') && tentativas++ < 6) timer = setTimeout(consultar, 5000);
      } catch (e) { setErro((e as Error).message); }
    };
    consultar();
    return () => clearTimeout(timer);
  }, [pedidoId, paymentId]); // eslint-disable-line react-hooks/exhaustive-deps

  const status = pedido?.status ?? (resultado === 'sucesso' ? 'processando' : resultado === 'falha' ? 'recusado' : 'pendente');
  const view = status === 'pago'
    ? { cls: 'ok', Icon: CircleCheck, titulo: 'Pagamento aprovado!', texto: 'Tudo certo. Seu acesso já foi liberado e o NeuraManager está disponível.' }
    : status === 'recusado' || status === 'cancelado'
      ? { cls: 'fail', Icon: CircleX, titulo: 'Pagamento não concluído', texto: 'O pagamento foi recusado ou cancelado. Nenhum valor foi cobrado — você pode tentar novamente.' }
      : status === 'processando'
        ? { cls: 'wait', Icon: Loader2, titulo: 'Confirmando pagamento...', texto: 'Estamos conferindo seu pagamento com o Mercado Pago.' }
        : { cls: 'wait', Icon: Clock, titulo: 'Pagamento em processamento', texto: 'Assim que o Mercado Pago confirmar (Pix e cartão costumam ser imediatos; boleto leva até 3 dias úteis), liberamos seu acesso automaticamente.' };

  return (
    <section className="result grid-bg">
      <motion.div className="result-card" initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
        <motion.span className={`result-icon ${view.cls}`} initial={{ scale: 0 }} animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.15 }}>
          <view.Icon className={`icon${status === 'processando' ? ' spin' : ''}`} />
        </motion.span>
        <h1>{view.titulo}</h1>
        <p className="card-text" style={{ fontSize: 15 }}>{view.texto}</p>
        {pedido && <p className="card-text">Pedido <code className="code">#{pedido.id.slice(0, 8)}</code> · {money(pedido.total)}</p>}
        {erro && <p className="field-error">{erro}</p>}
        <div className="row" style={{ justifyContent: 'center' }}>
          {status === 'pago' ? <Button to="/neuramanager">Abrir o NeuraManager</Button> : <Button to="/conta/planos">Ver planos</Button>}
          <Button variant="ghost" to="/conta/pedidos">Meus pedidos</Button>
        </div>
      </motion.div>
    </section>
  );
}
