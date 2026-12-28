/**
 * Guardar coisas no navegador sem quebrar a tela: com os cookies bloqueados, só encostar no armazenamento já dá erro.
 *   local    continua depois de fechar o navegador
 *   sessao   some ao fechar a aba (rascunhos). Chaves de rascunho: "nf.<tela>.<id da conta>"
 */
function guarda(qual: 'localStorage' | 'sessionStorage') {
  return {
    ler: (chave: string): string | null => { try { return window[qual].getItem(chave); } catch { return null; } },
    gravar: (chave: string, valor: string): void => { try { window[qual].setItem(chave, valor); } catch { /* bloqueado ou cheio */ } },
    apagar: (chave: string): void => { try { window[qual].removeItem(chave); } catch { /* bloqueado */ } },
  };
}
export const local = guarda('localStorage');
export const sessao = guarda('sessionStorage');

/** A pessoa clicou em Sair: num computador compartilhado, o que ela estava escrevendo não pode ficar para a próxima. */
export function apagarRascunhos() {
  try { Object.keys(window.sessionStorage).filter((k) => k.startsWith('nf.')).forEach((k) => window.sessionStorage.removeItem(k)); }
  catch { /* bloqueado */ }
}
