/** Campo de senha com botão de mostrar/esconder e (opcional) barra de força. */
import { useId, useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { passwordScore } from '../../lib/format';

const COLORS = ['#f87171', '#f59e0b', '#38bdf8', '#22d3a7'];
const LABELS = ['Muito fraca', 'Fraca', 'Boa', 'Forte'];

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> { label: string; showStrength?: boolean; icon?: boolean }

export function PasswordField({ label, showStrength, icon = true, value, ...rest }: Props) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const v = String(value ?? '');
  const score = passwordScore(v);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="input-wrap">
        {icon && <Lock className="icon icon-sm" aria-hidden />}
        <input id={id} className="input" type={visible ? 'text' : 'password'} value={value} style={icon ? undefined : { paddingLeft: 14 }} {...rest} />
        <button type="button" className="input-action" onClick={() => setVisible((x) => !x)}
          aria-label={visible ? 'Esconder senha' : 'Mostrar senha'} aria-pressed={visible}>
          {visible ? <EyeOff className="icon icon-sm" /> : <Eye className="icon icon-sm" />}
        </button>
      </div>
      {showStrength && (
        <div className="strength" aria-live="polite">
          <div className="strength-bar" aria-hidden>
            {[0, 1, 2, 3].map((i) => <i key={i} style={{ background: i < score ? COLORS[score - 1] : undefined }} />)}
          </div>
          {v ? (
            <span className="field-hint" style={{ color: score ? COLORS[score - 1] : undefined, fontWeight: 600 }}>
              Força da senha: {(LABELS[score - 1] || LABELS[0]).toLowerCase()}
            </span>
          ) : <span className="field-hint">Pelo menos 8 caracteres, com letras e números.</span>}
        </div>
      )}
    </div>
  );
}
