/**
 * Carrega uma página sob demanda e se recupera de deploy novo.
 *
 * Cada deploy troca os nomes dos arquivos (RecuperarSenha-ABC.js vira RecuperarSenha-XYZ.js). Quem estava com o
 * site aberto antes ainda tem a lista antiga e, ao abrir outra página, pede um arquivo que não existe mais.
 * Quando isso acontece, recarregamos a página uma vez: o navegador pega a versão nova e segue normal.
 * A marca no sessionStorage evita ficar recarregando sem parar se o problema for outro (ex.: sem internet).
 */
import { lazy, type ComponentType } from 'react';
import { sessao } from './guardado';

const CHAVE = 'nf.recarregou-versao';

export function recarregarPorVersaoNova(): boolean {
  const ultima = Number(sessao.ler(CHAVE) || 0);
  if (Date.now() - ultima < 30_000) return false; // já tentou há pouco: deixa o erro aparecer
  sessao.gravar(CHAVE, String(Date.now()));
  if (!sessao.ler(CHAVE)) return false; // armazenamento bloqueado: sem a marca, recarregaria sem parar
  window.location.reload();
  return true;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- cada página tem as suas propriedades
export function carregarPagina<T extends ComponentType<any>>(importar: () => Promise<{ default: T }>) {
  return lazy(() => importar().catch((err) => {
    if (recarregarPorVersaoNova()) return new Promise<never>(() => {}); // a página vai recarregar
    throw err;
  }));
}
