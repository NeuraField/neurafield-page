/** Menu lateral no modo "Organizar abas": arrastar ou usar as setas muda a ordem, que fica salva nas preferências. */
import { useRef, useState } from 'react';
import { MotionConfig, Reorder } from 'motion/react';
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react';
import { FONTE_PADRAO, usePrefs } from '../../context/PrefsContext';
import type { NavItem } from '../../lib/nav';
import { Button } from '../ui/Button';

export function OrganizarAbas({ abas }: { abas: NavItem[] }) {
  const { prefs, setPrefs } = usePrefs();
  const [aviso, setAviso] = useState('');   // para leitores de tela
  const caixa = useRef<HTMLDivElement>(null);
  const zoom = prefs.fontSize / FONTE_PADRAO;   // o menu cresce com a letra (base.css): sem isto, a aba correria na frente do dedo
  const salvar = (lista: NavItem[]) => setPrefs({ menuOrdem: lista.map((i) => i.to) });

  const mover = (n: number, passo: -1 | 1) => {
    const para = n + passo;
    if (para < 0 || para >= abas.length) return;
    const lista = [...abas];
    [lista[n], lista[para]] = [lista[para], lista[n]];
    salvar(lista);
    setAviso(`${lista[para].label} agora é a aba ${para + 1} de ${lista.length}.`);
  };

  return (
    <div className="organizar" ref={caixa}>
      <p className="organizar-dica">Arraste ou use as setas.</p>
      <MotionConfig transformPagePoint={(p) => ({ x: p.x / zoom, y: p.y / zoom })}>
      <Reorder.Group axis="y" as="ul" values={abas} onReorder={salvar} className="organizar-lista">
        {abas.map((i, n) => (
          <Reorder.Item key={i.to} as="li" value={i} className="organizar-item" dragConstraints={caixa} dragElastic={0.05}>
            <GripVertical className="icon icon-sm" aria-hidden />
            <span>{i.label.startsWith('Neura') ? <>Neura<wbr />{i.label.slice(5)}</> : i.label}</span>
            {/* aria-disabled (e não disabled): na ponta da lista o foco continua no botão */}
            <button type="button" aria-label={`Subir ${i.label}`} aria-disabled={n === 0} onClick={() => mover(n, -1)}><ChevronUp className="icon icon-sm" aria-hidden /></button>
            <button type="button" aria-label={`Descer ${i.label}`} aria-disabled={n === abas.length - 1} onClick={() => mover(n, 1)}><ChevronDown className="icon icon-sm" aria-hidden /></button>
          </Reorder.Item>
        ))}
      </Reorder.Group>
      </MotionConfig>
      {prefs.menuOrdem.length > 0 && (
        <Button variant="text" size="sm" onClick={() => { setPrefs({ menuOrdem: [] }); setAviso('As abas voltaram para a ordem padrão.'); }}>Voltar à ordem padrão</Button>
      )}
      <p className="sr-only" role="status">{aviso}</p>
    </div>
  );
}
