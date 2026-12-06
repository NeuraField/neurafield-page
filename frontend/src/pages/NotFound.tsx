import { motion } from 'motion/react';
import { Button } from '../components/ui/Button';

export default function NotFound() {
  return (
    <section className="not-found grid-bg">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
        <b className="gradient-text">404</b>
        <h1 className="h1-settings">Página não encontrada</h1>
        <p className="card-text" style={{ fontSize: 15, maxWidth: 420 }}>O endereço pode ter mudado ou a página não existe mais.</p>
        <Button to="/">Voltar para o início</Button>
      </motion.div>
    </section>
  );
}
