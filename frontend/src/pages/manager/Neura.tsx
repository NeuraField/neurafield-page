/** Neura no NeuraManager: instruções (prompt global e de cada produto), memória e consumo de IA por produto. */
import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { ManagerNav } from '../../components/manager/ManagerNav';
import { PainelNeura } from '../../components/manager/PainelNeura';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { PRODUTOS, type UsoIA } from '../../lib/neuraflow';

export default function Neura() {
  const { user, isDemo } = useAuth();
  const [uso, setUso] = useState<UsoIA | null>(null);
  const liberado = Boolean(user?.temAcessoManager) && !isDemo;
  useEffect(() => { if (liberado) api.neuraflow.uso().then(setUso).catch(() => {}); }, [liberado]);

  if (!liberado) {
    return (
      <div className="content narrow"><div className="panel" style={{ alignItems: 'center', textAlign: 'center' }}>
        <Lock className="icon icon-lg" /><h2>Disponível depois da primeira compra</h2>
        <Button to="/conta/planos">Ver planos</Button></div></div>
    );
  }
  const nivel = user!.teste ? 'Teste do Core' : user!.proprietario || user!.nivel === 'core' ? 'Core' : 'Essencial';
  return (
    <>
      <PageHeader eyebrow={`NeuraManager · Plano ${nivel}`} title="Memória da " highlight="Neura"
        subtitle="Diga como a Neura deve trabalhar para você e veja o que ela lembra. Vale para NeuraBot, NeuraSheet e NeuraWave."
/>
      <div className="content">
        <ManagerNav />
        {uso && (
          <div className="panel">
            <div className="row-between"><h2>IA usada este mês</h2><span className="card-text">renova em {uso.renova_em}</span></div>
            <div className="stats">
              {PRODUTOS.map((p) => {
                const u = uso.produtos?.[p.slug];
                return (
                  <div key={p.slug} className="stat">
                    <b>{!u ? '—' : u.ilimitado ? '∞' : `${Math.round(u.percentual ?? 0)}%`}</b>
                    <span>{p.nome}{u && !u.ilimitado && u.limite != null ? ` · ${Math.round(u.usado).toLocaleString('pt-BR')} de ${u.limite.toLocaleString('pt-BR')} créditos` : ''}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <PainelNeura />
      </div>
    </>
  );
}
