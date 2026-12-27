/** Layout das telas de entrada: painel da marca à esquerda e formulário à direita. */
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { CircleX, KeyRound, ShieldCheck, Zap } from 'lucide-react';
import { Backdrop } from '../../components/layout/AppShell';
import { asset } from '../../lib/config';
import { useTituloDaPagina } from '../../lib/titulos';

function Brand() {
  return (
    <Link to="/" className="brand" aria-label="NeuraField, ir para o início" style={{ padding: 0 }}>
      <img src={asset('assets/imgs/nflogo-192.webp')} alt="" />
      <span><span className="brand-name">Neura<span>Field</span></span><span className="brand-tag">Plataforma</span></span>
    </Link>
  );
}

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  useTituloDaPagina();
  return (
    <div className="auth">
      <Backdrop />
      <aside className="auth-aside">
        <div className="grid-bg" />
        <Brand />
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
          <h2>Ferramentas simples para <span className="gradient-text">o dia a dia do seu negócio.</span></h2>
          <p>Atendimento, planilhas e redes sociais, tudo gerenciado em um lugar.</p>
        </motion.div>
        <motion.ul className="auth-features" initial="h" animate="s"
          variants={{ h: {}, s: { transition: { staggerChildren: 0.1, delayChildren: 0.3 } } }}>
          {([[ShieldCheck, 'Senha criptografada e e-mail verificado'], [KeyRound, 'Sem chave de API para configurar'],
            [Zap, 'Pagamento pelo Mercado Pago']] as const).map(([Icon, t]) => (
            <motion.li key={t} variants={{ h: { opacity: 0, x: -12 }, s: { opacity: 1, x: 0 } }}>
              <span className="icon-tile" style={{ width: 34, height: 34 }}><Icon className="icon" /></span>{t}
            </motion.li>
          ))}
        </motion.ul>
      </aside>
      <main className="auth-main" id="conteudo">
        <motion.div className="auth-card" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
          <div className="auth-mobile-brand"><Brand /></div>
          <div><h1>{title}</h1><p className="sub">{subtitle}</p></div>
          {children}
        </motion.div>
      </main>
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <motion.div className="notice notice-error" role="alert" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
      <CircleX className="icon" /><p>{message}</p>
    </motion.div>
  );
}
