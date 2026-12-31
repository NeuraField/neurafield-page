/**
 * Órbita interativa da página inicial: o logo no centro e os módulos da NeuraField girando em volta,
 * cada órbita com a sua bolinha azul.
 *   - Passar o mouse num nome: a órbita dele para, o nome "abre" mostrando ícone e descrição,
 *     e o logo vira o ícone daquele módulo (com um giro e uma onda de luz).
 *   - Passar o mouse no logo: ele dá uma cambalhota e todas as órbitas se afastam e aceleram.
 *   - Clicar num nome leva ao módulo (o NeuraHub, que é esta página, desce até a lista de módulos).
 * Os nomes giram todos no mesmo ritmo (como um bloco só), para nunca se encostarem;
 * só as bolinhas azuis têm velocidades diferentes.
 * Com "Reduzir animações" ligado, tudo fica parado (regra global em tokens.css).
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { LayoutGrid, Link2, ShoppingBag, SlidersHorizontal, Users, type LucideIcon } from 'lucide-react';
import { asset } from '../../lib/config';

interface Modulo { nome: string; to: string; icon: LucideIcon; texto: string; angulo: number }
interface Anel { tamanho: number; duracao: number; pontoDuracao: number; reverso?: boolean; modulos: Modulo[] }

const ANEIS: Anel[] = [
  { tamanho: 84, duracao: 70, pontoDuracao: 22, modulos: [
    { nome: 'NeuraPlace', to: '/neuraplace', icon: ShoppingBag, texto: 'Produtos à venda', angulo: -40 },
    { nome: 'NeuraCollaborators', to: '/neuracollaborators', icon: Users, texto: 'Ajude a NF a crescer', angulo: 140 },
  ] },
  { tamanho: 64, duracao: 70, pontoDuracao: 15, reverso: true, modulos: [
    { nome: 'NeuraPartners', to: '/neurapartners', icon: Link2, texto: 'Alianças estratégicas', angulo: 200 },
    { nome: 'NeuraManager', to: '/neuramanager', icon: SlidersHorizontal, texto: 'Gestão dos produtos', angulo: 20 },
  ] },
  { tamanho: 44, duracao: 70, pontoDuracao: 9, reverso: true, modulos: [
    { nome: 'NeuraHub', to: '/', icon: LayoutGrid, texto: 'O núcleo da plataforma', angulo: 270 },
  ] },
];

const posicao = (angulo: number) => {
  const rad = (angulo * Math.PI) / 180;
  return { left: `${50 + 50 * Math.cos(rad)}%`, top: `${50 + 50 * Math.sin(rad)}%` };
};

export function Orbit() {
  const [ativo, setAtivo] = useState<Modulo | null>(null);
  const [agitado, setAgitado] = useState(false);

  return (
    <motion.div className={`orbit${agitado ? ' is-agitado' : ''}${ativo ? ' has-ativo' : ''}`}
      initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
      {ANEIS.map((anel, i) => (
        <div key={i} className={`orbit-ring${anel.reverso ? ' is-reverse' : ''}`}
          style={{ width: `${anel.tamanho}%`, height: `${anel.tamanho}%`, '--dur': `${anel.duracao}s` } as React.CSSProperties}>
          {/* Bolinha azul: corre na órbita num ritmo próprio */}
          <div className="orbit-track" style={{ '--dur': `${anel.pontoDuracao}s` } as React.CSSProperties}><span className="orbit-dot" /></div>
          {anel.modulos.map((m) => (
            <div key={m.nome} className="orbit-item" style={posicao(m.angulo)}>
              <Link to={m.to} className={`orbit-pill${ativo?.nome === m.nome ? ' is-active' : ''}`}
                onMouseEnter={() => setAtivo(m)} onMouseLeave={() => setAtivo(null)}
                onFocus={() => setAtivo(m)} onBlur={() => setAtivo(null)}
                onClick={(e) => {
                  // NeuraHub é esta página: em vez de "recarregar", desce até os módulos
                  if (m.to !== '/') return;
                  e.preventDefault();
                  document.getElementById('produtos')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}>
                <m.icon className="icon" aria-hidden />
                <span className="orbit-pill-txt">
                  <span>{m.nome}</span>
                  <small>{m.texto}</small>
                </span>
              </Link>
            </div>
          ))}
        </div>
      ))}

      <button type="button" className="orbit-core" aria-label="NeuraField"
        onMouseEnter={() => setAgitado(true)} onMouseLeave={() => setAgitado(false)}
        onClick={() => { setAgitado(true); setTimeout(() => setAgitado(false), 900); }}>
        <span className="orbit-wave" key={ativo?.nome ?? (agitado ? 'agitado' : 'calmo')} aria-hidden />
        <AnimatePresence mode="wait" initial={false}>
          {ativo ? (
            <motion.span key={ativo.nome} className="orbit-core-icon"
              initial={{ rotateY: -90, scale: 0.6, opacity: 0 }} animate={{ rotateY: 0, scale: 1, opacity: 1 }}
              exit={{ rotateY: 90, scale: 0.6, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 22 }}>
              <ativo.icon className="icon" />
            </motion.span>
          ) : (
            <motion.img key="logo" src={asset('assets/imgs/nflogo-192.webp')} alt="" className="orbit-logo"
              initial={{ rotateY: 90, scale: 0.6, opacity: 0 }}
              animate={agitado ? { rotate: [0, -16, 360], scale: [1, 1.18, 1.08], opacity: 1, rotateY: 0 } : { rotate: 0, scale: 1, opacity: 1, rotateY: 0 }}
              exit={{ rotateY: -90, scale: 0.6, opacity: 0 }}
              transition={agitado ? { duration: 0.8, ease: [0.22, 1, 0.36, 1] } : { type: 'spring', stiffness: 300, damping: 20 }} />
          )}
        </AnimatePresence>
      </button>
    </motion.div>
  );
}
