import { useEffect, useState } from 'react';
import { onLentidao } from '../../lib/api';

/** Aviso discreto enquanto a API demora a responder (ex.: acordando no plano grátis do Render). */
export function ServidorAcordando() {
  const [lenta, setLenta] = useState(false);
  useEffect(() => onLentidao(setLenta), []);
  if (!lenta) return null;
  return (
    <div className="server-waking" role="status" aria-live="polite">
      <span className="server-waking-dot" aria-hidden="true" />
      Conectando ao servidor… na primeira visita pode levar até 1 minuto.
    </div>
  );
}
