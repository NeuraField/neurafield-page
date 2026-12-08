const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const data = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
const dataHora = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** 4990 → "R$ 49,90" */
export const money = (centavos: number) => brl.format(centavos / 100);
export const date = (iso?: string | null) => (iso ? data.format(new Date(iso)) : '—');
export const dateTime = (iso?: string | null) => (iso ? dataHora.format(new Date(iso)) : '—');

export const initials = (nome?: string) =>
  (nome || 'NF').trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || 'NF';

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Força da senha de 0 a 4 (mesma regra do backend: tamanho, maiúscula, número, símbolo). */
export function passwordScore(v: string) {
  let s = 0;
  if (v.length >= 8) s++;
  if (/[A-Z]/.test(v)) s++;
  if (/[0-9]/.test(v)) s++;
  if (/[^A-Za-z0-9]/.test(v)) s++;
  return s;
}

/** Salva um arquivo vindo da API no computador do usuário. */
export function salvarArquivo(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const bytes = (n: number) => (n < 1024 ? `${n} B` : n < 1024 ** 2 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 ** 2).toFixed(1)} MB`);
