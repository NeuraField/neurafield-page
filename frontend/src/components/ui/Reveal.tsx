/** Animações de entrada: o conteúdo sobe e aparece suavemente quando entra na tela. */
import { motion, type HTMLMotionProps, type Variants } from 'motion/react';

const EASE = [0.22, 1, 0.36, 1] as const;

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

type DivProps = HTMLMotionProps<'div'> & { delay?: number };

/** Um bloco que aparece ao entrar na tela. */
export function Reveal({ delay = 0, children, ...rest }: DivProps) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.6, delay, ease: EASE }} {...rest}>
      {children}
    </motion.div>
  );
}

/** Container cujos filhos (<StaggerItem>) aparecem um depois do outro. */
export function Stagger({ children, gap = 0.07, ...rest }: HTMLMotionProps<'div'> & { gap?: number }) {
  return (
    <motion.div initial="hidden" whileInView="show" viewport={{ once: true, margin: '-40px' }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap } } }} {...rest}>
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, ...rest }: HTMLMotionProps<'div'>) {
  return <motion.div variants={fadeUp} {...rest}>{children}</motion.div>;
}
