/**
 * O átomo da NeuraField (página inicial): o logo no centro, os três produtos na órbita de dentro e as áreas da
 * plataforma na de fora. Cada órbita tem o seu elétron, na cor de um produto, deixando um rastro.
 *   - Passar o mouse (ou o foco) num nome: tudo para, ele se destaca e o logo vira o ícone dele, com um giro e uma onda.
 *   - Passar o mouse no logo: ele dá uma cambalhota, as órbitas se afastam e os nomes balançam.
 *   - Clicar num nome leva à página dele.
 * Os nomes giram todos no mesmo ritmo (como um bloco só), para nunca se encostarem; só os elétrons têm velocidades
 * diferentes. O botão do canto pausa o giro; com "Reduzir animações" ligado, tudo já fica parado (regra global em tokens.css).
 */
import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { FileSpreadsheet, Link2, Megaphone, MessageCircle, Pause, Play, ShoppingBag, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import { asset } from '../../lib/config';

interface Modulo { nome: string; to: string; icon: LucideIcon; texto: string; angulo: number; cor?: string }
interface Anel { tamanho: number; eletron: { cor: string; duracao: number; reverso?: boolean }; modulos: Modulo[] }

const ANEIS: Anel[] = [
  { tamanho: 54, eletron: { cor: 'var(--cor-bot)', duracao: 11, reverso: true }, modulos: [
    { nome: 'NeuraBot', to: '/neurabot', icon: MessageCircle, texto: 'atende clientes', angulo: -90, cor: 'var(--cor-bot)' },
    { nome: 'NeuraSheet', to: '/neurasheet', icon: FileSpreadsheet, texto: 'confere planilhas', angulo: 30, cor: 'var(--cor-sheet)' },
    { nome: 'NeuraWave', to: '/neurawave', icon: Megaphone, texto: 'cria seus posts', angulo: 150, cor: 'var(--cor-wave)' },
  ] },
  { tamanho: 74, eletron: { cor: 'var(--cor-sheet)', duracao: 17 }, modulos: [
    { nome: 'NeuraManager', to: '/neuramanager', icon: SlidersHorizontal, texto: 'seu painel', angulo: -30 },
    { nome: 'NeuraPlace', to: '/neuraplace', icon: ShoppingBag, texto: 'a loja', angulo: 90 },
    { nome: 'NeuraPartners', to: '/neurapartners', icon: Link2, texto: 'parceiros', angulo: 210 },
  ] },
  { tamanho: 97, eletron: { cor: 'var(--cor-wave)', duracao: 26, reverso: true }, modulos: [] },
];

const posicao = (angulo: number) => {
  const rad = (angulo * Math.PI) / 180;
  return { left: `${50 + 50 * Math.cos(rad)}%`, top: `${50 + 50 * Math.sin(rad)}%` };
};

/** Troca do centro: um sai de lado bem rápido e o outro entra girando (se a saída demorar, o meio fica vazio). */
const sai = (lado: 90 | -90) => ({ rotateY: lado, scale: 0.6, opacity: 0, transition: { duration: 0.12, ease: 'easeIn' as const } });

export function Orbit() {
  const [ativo, setAtivo] = useState<Modulo | null>(null);
  const [agitado, setAgitado] = useState(false);
  const [pausado, setPausado] = useState(false);
  const pausa = pausado ? 'Continuar animação' : 'Pausar animação';

  return (
    <motion.div className={`orbit${agitado ? ' is-agitado' : ''}${ativo || pausado ? ' is-parado' : ''}${ativo ? ' has-ativo' : ''}`} role="group" aria-label="Produtos e áreas da NeuraField"
      initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
      {/* Primeiro todas as linhas, depois todos os nomes: nenhuma linha passa por cima de um nome */}
      {ANEIS.map((anel) => (
        <div key={anel.tamanho} className="orbit-ring" style={{ width: `${anel.tamanho}%`, height: `${anel.tamanho}%` }} aria-hidden>
          <div className={`orbit-track${anel.eletron.reverso ? ' is-reverse' : ''}`}
            style={{ '--dur': `${anel.eletron.duracao}s`, '--cor': anel.eletron.cor } as CSSProperties}><span className="orbit-dot" /></div>
        </div>
      ))}
      {ANEIS.filter((anel) => anel.modulos.length > 0).map((anel) => (
        <div key={anel.tamanho} className="orbit-ring is-nomes" style={{ width: `${anel.tamanho}%`, height: `${anel.tamanho}%` }}>
          {anel.modulos.map((m) => (
            <div key={m.nome} className="orbit-item" style={{ ...posicao(m.angulo), ...(m.cor && { '--cor': m.cor }) } as CSSProperties}>
              <Link to={m.to} className={`orbit-pill${ativo?.nome === m.nome ? ' is-active' : ''}`}
                onMouseEnter={() => setAtivo(m)} onMouseLeave={() => setAtivo(null)}
                onFocus={() => setAtivo(m)} onBlur={() => setAtivo(null)}>
                <m.icon className="icon" aria-hidden />
                <span>{m.nome}<small>{m.texto}</small></span>
              </Link>
            </div>
          ))}
        </div>
      ))}

      <div className="orbit-core" aria-hidden style={ativo?.cor ? { '--cor': ativo.cor } as CSSProperties : undefined}
        onMouseEnter={() => setAgitado(true)} onMouseLeave={() => setAgitado(false)}
        onClick={() => { setAgitado(true); setTimeout(() => setAgitado(false), 900); }}>
        <span className="orbit-wave" key={ativo?.nome ?? (agitado ? 'agitado' : 'calmo')} />
        <AnimatePresence mode="wait" initial={false}>
          {ativo ? (
            <motion.span key={ativo.nome} className="orbit-core-icon"
              initial={{ rotateY: -90, scale: 0.6, opacity: 0 }} animate={{ rotateY: 0, scale: 1, opacity: 1 }}
              exit={sai(90)} transition={{ type: 'spring', stiffness: 380, damping: 22 }}>
              <ativo.icon className="icon" />
            </motion.span>
          ) : (
            <motion.img key="logo" src={asset('assets/imgs/nflogo.webp')} alt="" width={384} height={384} className="orbit-logo"
              initial={{ rotateY: 90, scale: 0.6, opacity: 0 }}
              animate={agitado ? { rotate: [0, -16, 360], scale: [1, 1.18, 1.08], opacity: 1, rotateY: 0 } : { rotate: 0, scale: 1, opacity: 1, rotateY: 0 }}
              exit={sai(-90)}
              transition={agitado ? { duration: 0.8, ease: [0.22, 1, 0.36, 1] } : { type: 'spring', stiffness: 300, damping: 20 }} />
          )}
        </AnimatePresence>
      </div>
      <button type="button" className="orbit-pausa" aria-label={pausa} title={pausa} onClick={() => setPausado((p) => !p)}>
        {pausado ? <Play className="icon" aria-hidden /> : <Pause className="icon" aria-hidden />}
      </button>
    </motion.div>
  );
}
