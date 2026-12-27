/**
 * Células da NeuraSheet no padrão brasileiro: o que a pessoa digita ↔ o valor guardado.
 * A mesma regra de número vale na leitura de arquivos (neuraflow: neurasheet/modules/mod_actions/read.py).
 * Testes: node --test tests/celula.test.mjs
 */
import type { Celula } from './neura';

const SIMPLES = /^-?(0|[1-9]\d*)(\.\d+)?$/;
const MILHAR = /^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/;
const DATA_BR = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})(T00:00:00)?$/;

/**
 * Só vira número o que é claramente número: "12,05", "1.200", "1.200,00", "R$ 45,00", "12.05".
 * Zero na frente (CEP, CPF) e mais de 15 dígitos (chave de nota) continuam texto, porque o número perderia dígitos.
 * Data completa é guardada como AAAA-MM-DD.
 */
export function paraCelula(texto: string): Celula {
  const t = texto.trim();
  if (!t) return null;
  const d = DATA_BR.exec(t);
  if (d) {
    const iso = `${d[3]}-${d[2]}-${d[1]}`;
    const real = new Date(`${iso}T00:00:00Z`);
    return !Number.isNaN(+real) && real.toISOString().startsWith(iso) ? iso : texto;   // 31/02 não existe: fica como foi escrito
  }
  const semReais = t.replace(/^(-?)\s*R\$\s*/, '$1');
  const n = (MILHAR.test(semReais) ? semReais.replace(/\./g, '') : semReais).replace(',', '.');
  if (SIMPLES.test(n) && n.replace(/\D/g, '').length <= 15) return Number(n);
  return texto;
}

/** Mostra o valor inteiro, sem arredondar e sem ponto de milhar. */
export function formatarCelula(v: Celula | undefined): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return String(v).replace('.', ',');
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  const d = DATA_ISO.exec(v);
  return d ? `${d[3]}/${d[2]}/${d[1]}` : v;
}
