/** Grupo de opções de seleção única, com o fundo do item ativo deslizando entre eles. */
import { useId } from 'react';
import { motion } from 'motion/react';

interface Option<T extends string> { value: T; label: string }
interface Props<T extends string> {
  options: Option<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  segmented?: boolean;
}

export function ChipGroup<T extends string>({ options, value, onChange, label, segmented }: Props<T>) {
  const id = useId();
  return (
    <div className={segmented ? 'segmented' : 'chips'} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className="chip" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.value === value && (
            <motion.span layoutId={`chip-${id}`} className="chip-bg" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />
          )}
          {o.label}
        </button>
      ))}
    </div>
  );
}
