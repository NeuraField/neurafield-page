/**
 * Volta do Mercado Pago: /pagamento/sucesso | pendente | falha
 * O Mercado Pago manda ?payment_id=...&external_reference=<id do pedido>; a volta da assinatura traz ?pedido=<id>.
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
import { TEXTO_COBRANDO, type Pedido } from '../lib/pagamentos';

export default function PagamentoResultado() {
  const { resultado } = useParams();
  const [params] = useSearchParams();
  const pedidoId = params.get('external_reference') || params.get('pedido');
  const paymentId = params.get('payment_id') || params.get('collection_id');
  const { refresh } = useAuth();
  const { play } = useSound();
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [erro, setErro] = useState('');
  const [rodada, setRodada] = useState(0);
  const [parou, setParou] = useState(false);

  useEffect(() => {
    if (!pedidoId) return;
    setErro(''); setParou(false);
    let tentativas = 0;
    let timer: ReturnType<typeof setTimeout>;
    const consultar = async () => {
      try {
        const { pedido: p } = await api.pedidos.detalhe(pedidoId, paymentId);
        setPedido(p);
        if (p.status === 'pago') { await refresh(); play('submit'); return; }
        // Pagamento ainda processando (ex.: Pix): consulta de novo algumas vezes
        if (p.status === 'pendente' || p.status === 'em_analise') {
          if (tentativas++ < 6) timer = setTimeout(consultar, 5000); else setParou(true);
        }
      } catch (e) { setErro((e as Error).message); setParou(true); }
    };
    consultar();
    return () => clearTimeout(timer);
  }, [pedidoId, paymentId, rodada]); // eslint-disable-line react-hooks/exhaustive-deps

  const status = pedido?.status ?? (!pedidoId ? 'sem_pedido' : erro ? 'erro' : null) ?? (resultado === 'sucesso' ? 'processando' : resultado === 'falha' ? 'recusado' : 'pendente');
  const view = status === 'pago'
    ? { cls: 'ok', Icon: CircleCheck, titulo: 'Pagamento aprovado!', texto: 'Tudo certo. Seu acesso já foi liberado e o NeuraManager está disponível.' }
    : status === 'recusado' || status === 'cancelado'
      ? { cls: 'fail', Icon: CircleX, titulo: 'Pagamento não concluído', texto: 'O pagamento foi recusado ou cancelado, e nada foi cobrado. Você pode tentar de novo.' }
      : status === 'processando'
        ? { cls: 'wait', Icon: Loader2, titulo: 'Confirmando pagamento...', texto: 'Estamos conferindo seu pagamento com o Mercado Pago.' }
        : status === 'erro'
          ? { cls: 'wait', Icon: Clock, titulo: 'Não conseguimos conferir agora', texto: 'Se você pagou, está tudo certo: o acesso é liberado assim que o Mercado Pago confirmar.' }
          : status === 'sem_pedido'
            ? { cls: 'wait', Icon: Clock, titulo: 'Cadê o pedido?', texto: 'Este link veio sem o número do pedido. Veja a situação em Meus pedidos.' }
            : status === 'reembolsado'
              ? { cls: 'ok', Icon: CircleCheck, titulo: 'Pagamento devolvido', texto: 'O valor deste pedido foi devolvido pelo Mercado Pago.' }
              : pedido?.cobrando
                ? { cls: 'wait', Icon: Clock, titulo: 'Falta só a primeira cobrança', texto: TEXTO_COBRANDO }
                : { cls: 'wait', Icon: Clock, titulo: 'Aguardando a confirmação', texto: 'Pix e cartão costumam cair na hora; boleto leva até 3 dias úteis. Pode fechar esta página: quando o Mercado Pago confirmar, liberamos seu acesso e avisamos por e-mail.' };

  return (
    <section className="result grid-bg">
      <motion.div className="result-card" initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
        <motion.span className={`result-icon ${view.cls}`} initial={{ scale: 0 }} animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.15 }}>
          <view.Icon className={`icon${status === 'processando' ? ' spin' : ''}`} />
        </motion.span>
        <div role="status">
          <h1>{view.titulo}</h1>
          <p className="card-text" style={{ fontSize: 15, marginTop: 8 }}>{view.texto}</p>
        </div>
        {pedido && <p className="card-text">Pedido <code className="code">#{pedido.id.slice(0, 8)}</code> · {money(pedido.total)}</p>}
        {erro && <p className="field-error">{erro}</p>}
        <div className="row" style={{ justifyContent: 'center' }}>
          {status === 'pago' ? <Button to="/neuramanager">Abrir o NeuraManager</Button>
            : status === 'recusado' ? <Button to={`/checkout/${pedidoId}`}>Tentar de novo</Button>
              : parou ? <Button onClick={() => setRodada((r) => r + 1)}>Conferir de novo</Button>
                : status === 'cancelado' && <Button to="/planos">Ver planos</Button>}
          <Button variant="ghost" to="/conta/pedidos">Meus pedidos</Button>
        </div>
      </motion.div>
    </section>
  );
}
