/** Interruptor liga/desliga acessível (role="switch"), com o botãozinho deslizando. */
import { motion } from 'motion/react';

interface Props { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }

export function Switch({ checked, onChange, label, disabled }: Props) {
  return (
    <button type="button" role="switch" className="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={() => onChange(!checked)}>
      <motion.span className="switch-thumb" animate={{ x: checked ? 22 : 0 }}
        transition={{ type: 'spring', stiffness: 600, damping: 34 }} />
    </button>
  );
}
