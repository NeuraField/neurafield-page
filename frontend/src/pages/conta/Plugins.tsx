import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, Bell, Code2, Globe, Palette, Search, Volume2, type LucideIcon } from 'lucide-react';
import { ChipGroup } from '../../components/ui/ChipGroup';
import { Reveal } from '../../components/ui/Reveal';
import { Switch } from '../../components/ui/Switch';

/** Estado local por enquanto. TODO backend: GET /plugins e PUT /plugins/:id { ativo }. */
const INICIAL: { id: string; icon: LucideIcon; nome: string; cat: string; desc: string; on: boolean }[] = [
  { id: 'voice', icon: Volume2, nome: 'Leitor de tela NeuraVoice', cat: 'Acessibilidade', desc: 'Leitura em voz alta de qualquer página, com controle de velocidade.', on: true },
  { id: 'notif', icon: Bell, nome: 'Notificações no navegador', cat: 'Produtividade', desc: 'Receba avisos de compras, renovações e segurança em tempo real.', on: true },
  { id: 'hooks', icon: Code2, nome: 'Webhooks', cat: 'Integração', desc: 'Envie eventos da sua conta para outros sistemas automaticamente.', on: false },
  { id: 'ext', icon: Globe, nome: 'Extensão para navegador', cat: 'Extensão', desc: 'Acesse a NeuraField em um clique, direto da barra do navegador.', on: false },
  { id: 'rel', icon: BarChart3, nome: 'Relatórios automáticos', cat: 'Produtividade', desc: 'Resumo semanal de uso e atividade enviado por e-mail.', on: true },
  { id: 'tema', icon: Palette, nome: 'Tema personalizado', cat: 'Aparência', desc: 'Crie e salve suas próprias paletas de cores para a interface.', on: false },
];

export default function Plugins() {
  const [plugins, setPlugins] = useState(INICIAL);
  const [filtro, setFiltro] = useState<'all' | 'on' | 'off'>('all');
  const [q, setQ] = useState('');

  const lista = plugins.filter((p) => (filtro === 'all' || (filtro === 'on') === p.on)
    && `${p.nome} ${p.cat} ${p.desc}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="content">
      <Reveal className="row-between" style={{ alignItems: 'flex-end' }}>
        <div><h1 className="h1-settings">Plugins e extensões</h1>
          <p className="card-text" style={{ fontSize: 15, marginTop: 6 }}>Ative recursos extras e conecte a NeuraField às ferramentas que você já usa.</p></div>
        <div className="input-wrap" style={{ flex: '0 1 320px' }}>
          <Search className="icon icon-sm" aria-hidden />
          <input className="input" type="search" placeholder="Buscar plugins" aria-label="Buscar plugins" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </Reveal>
      <ChipGroup segmented label="Filtro" value={filtro} onChange={setFiltro}
        options={[{ value: 'all', label: 'Todos' }, { value: 'on', label: 'Ativos' }, { value: 'off', label: 'Disponíveis' }]} />

      <motion.div layout className="cards-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(290px, 100%), 1fr))' }}>
        <AnimatePresence mode="popLayout">
          {lista.map((p) => (
            <motion.article key={p.id} layout className="card card-link spotlight" initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.25 }}>
              <div className="row" style={{ gap: 14, flexWrap: 'nowrap' }}>
                <span className="icon-tile"><p.icon className="icon" /></span>
                <div style={{ flex: 1 }}><h2 className="card-title" style={{ fontSize: 17 }}>{p.nome}</h2>
                  <span className="card-text" style={{ fontSize: 12.5 }}>{p.cat}</span></div>
                <Switch label={`Ativar ${p.nome}`} checked={p.on}
                  onChange={(v) => setPlugins((l) => l.map((x) => x.id === p.id ? { ...x, on: v } : x))} />
              </div>
              <p className="card-text" style={{ flex: 1 }}>{p.desc}</p>
              <div className="card-foot"><span className={`tag tag-dot ${p.on ? 'tag-green' : 'tag-muted'}`}>{p.on ? 'Ativo' : 'Disponível'}</span>
                <span className="card-text" style={{ fontSize: 12.5 }}>Configuração em breve</span></div>
            </motion.article>
          ))}
        </AnimatePresence>
      </motion.div>
      {!lista.length && <div className="empty">Nenhum plugin encontrado.</div>}
    </div>
  );
}
