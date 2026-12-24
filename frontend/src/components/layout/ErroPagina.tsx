/** Tela de erro amigável do site, no lugar da tela padrão do React Router. */
import { useRouteError } from 'react-router-dom';

export function ErroPagina() {
  const erro = useRouteError();
  if (import.meta.env.DEV) console.error(erro);
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
      <div style={{ maxWidth: 440 }}>
        <p className="eyebrow">NeuraField</p>
        <h1 style={{ fontSize: 24, margin: '8px 0 12px' }}>Algo deu errado ao abrir esta página</h1>
        <p className="card-text" style={{ marginBottom: 20 }}>
          Pode ser uma atualização do site ou a internet oscilando. Recarregue a página para tentar de novo.
        </p>
        <div className="row" style={{ gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Recarregar</button>
          <a className="btn btn-ghost" href="/">Ir para o início</a>
        </div>
      </div>
    </main>
  );
}
