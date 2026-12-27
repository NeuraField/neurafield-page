/**
 * Link de indicação: quem do time (ou qual cliente) trouxe a pessoa. Ex.: https://neurafield.com.br/?de=ana
 * O nome fica guardado neste navegador por 30 dias e vai junto no cadastro; aparece no Painel NF, em Clientes.
 */
const CHAVE = 'nf_origem';
const TRINTA_DIAS = 30 * 86_400_000;

/** Guarda o `?de=` do endereço. O primeiro link vale: abrir outro depois não tira a venda de quem trouxe. */
export function guardarOrigem() {
  const de = new URLSearchParams(window.location.search).get('de')?.trim().toLowerCase();
  if (!de || !/^[a-z0-9-]{2,30}$/.test(de) || lerOrigem()) return;
  try { localStorage.setItem(CHAVE, JSON.stringify({ de, em: Date.now() })); } catch { /* navegador sem armazenamento */ }
}

export function lerOrigem(): string | undefined {
  try {
    const { de, em } = JSON.parse(localStorage.getItem(CHAVE) || '{}') as { de?: string; em?: number };
    return de && em && Date.now() - em < TRINTA_DIAS ? de : undefined;
  } catch { return undefined; }
}
