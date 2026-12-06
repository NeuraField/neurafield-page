import { useEffect, useState } from 'react';
import { ExternalLink, Receipt } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Reveal } from '../../components/ui/Reveal';
import { StatusTag } from '../../components/ui/StatusTag';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { dateTime, money } from '../../lib/format';
import type { Order } from '../../lib/types';

export default function Pedidos() {
  const { isDemo } = useAuth();
  const [pedidos, setPedidos] = useState<Order[] | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (isDemo) { setPedidos([]); return; }
    api.pedidos.listar().then((r) => setPedidos(r.pedidos)).catch((e) => { setErro(e.message); setPedidos([]); });
  }, [isDemo]);

  return (
    <div className="content" style={{ maxWidth: 1080 }}>
      <Reveal className="row-between" style={{ alignItems: 'flex-end' }}>
        <div><h1 className="h1-settings">Pedidos e pagamentos</h1>
          <p className="card-text" style={{ fontSize: 15, marginTop: 6 }}>Acompanhe suas compras e o status de cada pagamento.</p></div>
        <Button to="/neuraplace">Comprar produtos</Button>
      </Reveal>
      {erro && <div className="notice notice-error"><p>{erro}</p></div>}

      <Reveal className="table-wrap">
        <table className="table">
          <thead><tr><th scope="col">Pedido</th><th scope="col">Itens</th><th scope="col">Data</th><th scope="col">Total</th>
            <th scope="col">Status</th><th scope="col" style={{ textAlign: 'right' }}>Ações</th></tr></thead>
          <tbody>
            {pedidos === null && [0, 1, 2].map((i) => <tr key={i}><td colSpan={6}><div className="skeleton" style={{ height: 22 }} /></td></tr>)}
            {pedidos?.map((p) => (
              <tr key={p.id}>
                <td><code className="code">#{p.id.slice(0, 8)}</code></td>
                <td>{p.itens.map((i) => i.descricao).join(', ')}</td>
                <td className="card-text">{dateTime(p.criadoEm)}</td>
                <td className="mono-num"><strong>{money(p.total)}</strong></td>
                <td><StatusTag status={p.status} /></td>
                <td style={{ textAlign: 'right' }}>
                  {p.status === 'pendente' && p.checkoutUrl
                    ? <Button size="sm" onClick={() => window.location.assign(p.checkoutUrl!)}>Pagar <ExternalLink className="icon icon-sm" /></Button>
                    : <span className="card-text">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {pedidos?.length === 0 && (
          <div className="empty"><span className="icon-tile"><Receipt className="icon icon-lg" /></span>
            <strong>Nenhum pedido ainda</strong><p>Quando você comprar um produto ou plano, ele aparece aqui.</p></div>
        )}
      </Reveal>
    </div>
  );
}
