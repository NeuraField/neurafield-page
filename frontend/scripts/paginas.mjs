/**
 * Roda depois do build: copia dist/index.html para cada página pública com título, descrição e imagem próprios.
 * O Google e a prévia do WhatsApp leem o HTML puro, sem rodar o site. O Cloudflare entrega planos.html em /planos.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const SITE = 'https://neurafield.com.br';
const paginas = JSON.parse(readFileSync(new URL('../src/lib/paginas.json', import.meta.url), 'utf8'));
const base = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
const seguro = (t) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Troca o conteúdo de uma marca e para o build se ela sumiu do index.html (senão a prévia quebraria calada). */
function trocar(html, padrao, valor) {
  if (!padrao.test(html)) throw new Error(`index.html não tem ${padrao}`);
  return html.replace(padrao, (_, antes, depois) => antes + valor + depois);
}

let feitas = 0;
for (const [rota, p] of Object.entries(paginas)) {
  if (!p.publica || rota === '/') continue;
  const titulo = seguro(p.titulo.includes('NeuraField') ? p.titulo : `${p.titulo} | NeuraField`);
  const descricao = seguro(p.descricao);
  let html = trocar(base, /(<title>)[^<]*(<\/title>)/, titulo);
  html = trocar(html, /(<meta name="description" content=")[^"]*(")/, descricao);
  html = trocar(html, /(<link rel="canonical" href=")[^"]*(")/, SITE + rota);
  html = trocar(html, /(<meta property="og:url" content=")[^"]*(")/, SITE + rota);
  html = trocar(html, /(<meta property="og:title" content=")[^"]*(")/, titulo);
  html = trocar(html, /(<meta property="og:description" content=")[^"]*(")/, descricao);
  writeFileSync(new URL(`../dist${rota}.html`, import.meta.url), html);
  feitas += 1;
}
console.log(`${feitas} páginas com prévia própria`);
