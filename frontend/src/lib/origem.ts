/**
 * Link de indicação: quem trouxe a pessoa. Parceiros e colaboradores usam o código da conta deles (?de=ana-7k2m), que
 * gera comissão; o time pode usar só o nome (?de=ana). Fica guardado neste navegador por 30 dias e vai junto no
 * cadastro; aparece no Painel da NF, em Clientes.
 */
const CHAVE = 'nf_origem';
const TRINTA_DIAS = 30 * 86_400_000;

export const linkDeIndicacao = (codigo: string) => `https://neurafield.com.br/?de=${codigo}`;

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
