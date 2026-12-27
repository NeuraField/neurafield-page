/**
 * Botão padrão da NeuraField.
 *   <Button>Salvar</Button>                       → <button>
 *   <Button to="/neuraplace">Ir</Button>         → link interno (React Router)
 *   <Button href="https://...">Abrir</Button>     → link externo
 */
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

type Variant = 'primary' | 'ghost' | 'outline' | 'danger' | 'text';
type Size = 'sm' | 'md' | 'lg';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  icon?: boolean;
  loading?: boolean;
  to?: string;
  /** Vai junto com o link interno (ex.: para onde voltar depois do cadastro). */
  state?: unknown;
  href?: string;
  children?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = 'primary', size = 'md', block, icon, loading, to, state, href, className = '', children, disabled, type = 'button', ...rest },
  ref,
) {
  const cls = ['btn', `btn-${variant}`, size !== 'md' && `btn-${size}`, block && 'btn-block', icon && 'btn-icon', className]
    .filter(Boolean).join(' ');
  const content = <>{loading && <Loader2 className="icon spin" aria-hidden />}{children}</>;

  if (to) return <Link to={to} state={state} className={cls} aria-label={rest['aria-label']}>{content}</Link>;
  if (href) return <a href={href} className={cls} target="_blank" rel="noreferrer" aria-label={rest['aria-label']}>{content}</a>;
  return (
    <button ref={ref} type={type} className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {content}
    </button>
  );
});
