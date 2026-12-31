/** Layout das telas de entrada: painel da marca à esquerda e formulário à direita. */
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { CircleX, CreditCard, KeyRound, ShieldCheck } from 'lucide-react';
import { asset } from '../../lib/config';
import { useTituloDaPagina } from '../../lib/titulos';

function Brand() {
  return (
    <Link to="/" className="brand" aria-label="NeuraField, ir para o início" style={{ padding: 0 }}>
      <img src={asset('assets/imgs/nflogo-192.webp')} alt="" />
      <span className="brand-name">NeuraField</span>
    </Link>
  );
}

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  useTituloDaPagina();
  return (
    <div className="auth">
      <aside className="auth-aside tinta">
        <Brand />
        <div>
          <h2>Ferramentas simples para o dia a dia do seu negócio</h2>
          <p>Atendimento, planilhas e redes sociais, tudo gerenciado em um lugar.</p>
        </div>
        <ul className="auth-features">
          {([[ShieldCheck, 'Senha criptografada e e-mail verificado'], [KeyRound, 'Sem chave de API para configurar'],
            [CreditCard, 'Pagamento pelo Mercado Pago']] as const).map(([Icon, t]) => <li key={t}><Icon className="icon" aria-hidden />{t}</li>)}
        </ul>
      </aside>
      <main className="auth-main" id="conteudo">
        <div className="auth-card">
          <div className="auth-mobile-brand"><Brand /></div>
          <div><h1>{title}</h1><p className="sub">{subtitle}</p></div>
          {children}
        </div>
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
