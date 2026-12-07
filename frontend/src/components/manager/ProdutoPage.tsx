/**
 * Moldura das páginas dos produtos NeuraFlow no NeuraManager:
 * cabeçalho, aviso de modo demonstração da IA, abas e bloqueio para quem não comprou.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { Button } from '../ui/Button';
import { PageHeader } from '../ui/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import type { ProdutoNeura, UsoIA } from '../../lib/neuraflow';

interface Props<A extends string> {
  slug: ProdutoNeura;
  nome: string;
  subtitulo: string;
  abas: readonly { id: A; label: string }[];
  aba: A;
  onAba: (a: A) => void;
  children: ReactNode;
}

export function ProdutoPage<A extends string>({ slug, nome, subtitulo, abas, aba, onAba, children }: Props<A>) {
  const { user, isDemo } = useAuth();
  const [ia, setIa] = useState<'conectada' | 'demonstracao' | 'fora' | null>(null);
  const [uso, setUso] = useState<UsoIA | null>(null);
  const liberado = Boolean(user?.produtos.includes(slug)) && !isDemo;

  useEffect(() => {
    if (!liberado) return;
    api.neuraflow.status().then((s) => setIa(s.ia)).catch(() => setIa('fora'));
    api.neuraflow.uso().then(setUso).catch(() => {});
  }, [liberado]);

  const [titulo, destaque] = [nome.slice(0, 5), nome.slice(5)];

  if (!liberado) {
    return (
      <>
        <PageHeader eyebrow="NeuraManager" title={titulo} highlight={destaque} subtitle={subtitulo} />
        <div className="content narrow">
          <div className="panel" style={{ alignItems: 'center', textAlign: 'center' }}>
            <Lock className="icon icon-lg" />
            <h2>{nome} ainda não está liberado na sua conta</h2>
            <p className="card-text">Assim que a compra for confirmada, você configura tudo por aqui.</p>
            <Button to="/neuraplace">Ver no NeuraPlace</Button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader eyebrow="NeuraManager · Produto" title={titulo} highlight={destaque} subtitle={subtitulo}
        actions={<Button variant="ghost" to="/neuramanager">Voltar ao NeuraManager</Button>} />
      <div className="content">
        {ia === 'demonstracao' && (
          <div className="notice notice-warn"><p>
            <strong>Modo demonstração.</strong> A IA da Neura ainda não está ligada no servidor: as respostas são de exemplo.
          </p></div>
        )}
        {ia === 'fora' && (
          <div className="notice notice-error"><p>Os produtos NeuraFlow estão fora do ar no momento. Tente em instantes.</p></div>
        )}
        {uso && <BarraUso uso={uso} />}
        <div className="segmented" role="tablist" aria-label={`Seções do ${nome}`} style={{ alignSelf: 'flex-start', flexWrap: 'wrap' }}>
          {abas.map((a) => (
            <button key={a.id} type="button" role="tab" className="chip" aria-selected={aba === a.id} aria-pressed={aba === a.id}
              onClick={() => onAba(a.id)}
              style={aba === a.id ? { background: 'var(--accent)', color: 'var(--accent-ink, #fff)' } : undefined}>
              {a.label}
            </button>
          ))}
        </div>
        {children}
      </div>
    </>
  );
}

/** Quanto da cota de IA do mês o cliente já usou. A cota é só dele: não afeta os outros clientes. */
function BarraUso({ uso }: { uso: UsoIA }) {
  if (uso.ilimitado) {
    return <p className="card-text" style={{ fontSize: 13, margin: 0 }}>IA sem limite nesta conta · {uso.chamadas} usos este mês</p>;
  }
  const p = uso.percentual ?? 0;
  const cor = p >= 90 ? 'var(--danger)' : p >= 70 ? 'var(--warning)' : 'var(--accent)';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div className="row-between" style={{ fontSize: 13 }}>
        <span><strong>IA deste mês:</strong> {Math.round(p)}% usado</span>
        <span className="card-text">renova em {uso.renova_em}</span>
      </div>
      <div role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100} aria-label="Uso da IA no mês"
        style={{ height: 6, borderRadius: 99, background: 'var(--border)', overflow: 'hidden' }}>
        <div style={{ width: `${p}%`, height: '100%', background: cor }} />
      </div>
      {p >= 100 && (
        <div className="notice notice-warn"><p>O limite de IA do mês acabou. O resto continua funcionando; para mais IA agora,
          faça upgrade em <Link className="link" to="/conta/planos">Planos</Link>.</p></div>
      )}
    </div>
  );
}

/** Tag colorida do tipo de conta conectada. */
export function TagCanal({ tipo }: { tipo: string }) {
  const nomes: Record<string, string> = { telegram: 'Telegram', whatsapp: 'WhatsApp', instagram: 'Instagram', tiktok: 'TikTok' };
  return <span className="tag tag-cyan">{nomes[tipo] || tipo}</span>;
}
