/**
 * Título da aba e descrição de cada página. Os textos ficam em paginas.json, que também alimenta
 * scripts/paginas.mjs (um HTML por página pública, para o Google e a prévia do WhatsApp).
 */
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import paginas from './paginas.json';

interface Pagina { titulo: string; descricao?: string }
const TODAS = paginas as Record<string, Pagina>;

/** Página pedida; em endereços com código no fim (/checkout/123) vale a página de cima. */
export function paginaDe(caminho: string): Pagina | undefined {
  for (let c = caminho.replace(/\/$/, '') || '/'; c; c = c.slice(0, c.lastIndexOf('/'))) if (TODAS[c]) return TODAS[c];
  return undefined;
}

const comMarca = (titulo: string) => (titulo.includes('NeuraField') ? titulo : `${titulo} | NeuraField`);

/** Troca o título a cada navegação (o leitor de tela anuncia a página nova por ele). */
export function useTituloDaPagina() {
  const { pathname } = useLocation();
  useEffect(() => {
    const p = paginaDe(pathname);
    document.title = p ? comMarca(p.titulo) : 'Página não encontrada | NeuraField';
    document.querySelector('meta[name="description"]')?.setAttribute('content', p?.descricao ?? TODAS['/'].descricao!);
  }, [pathname]);
}
