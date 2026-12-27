/**
 * Despertador da neura-api: no plano grátis ela dorme depois de 15 minutos sem uso, e quem publica os posts agendados é
 * ela. Aqui guardamos a hora do próximo post e chamamos a neura-api dois minutos antes; de resto ela pode dormir (deixar
 * as duas APIs ligadas o mês inteiro passa das horas grátis).
 *
 * Só há um relógio: quem agenda, cancela ou remarca um post pelo site chama `conferir()`, que pergunta de novo a hora.
 */
const env = require('../config/env');
const neuraflow = require('./neuraflow.service');

const ANTES = 2 * 60_000;
const UM_DIA = 24 * 60 * 60_000;
const DEPOIS_DE_ERRO = 30 * 60_000;
/** Depois de acordar, dá tempo de a neura-api publicar antes de perguntarmos pelo próximo. */
const DEPOIS_DE_ACORDAR = 5 * 60_000;

let relogio = null;
let conferindo = null;
let deNovo = false;

function marcar(ms, tarefa) {
  clearTimeout(relogio);
  relogio = setTimeout(tarefa, Math.max(1_000, Math.min(ms, UM_DIA)));
  relogio.unref();
}

/** Quanto falta para acordar a neura-api. `null` = nenhum post agendado: não há motivo para acordar. */
function espera(proximo, agora = Date.now()) {
  const quando = proximo ? Date.parse(proximo) : NaN;
  return Number.isNaN(quando) ? null : Math.max(0, quando - agora - ANTES);
}

async function acordar() {
  try {
    await neuraflow.chamar('GET', '/health', { tempo: 120_000 });
    marcar(DEPOIS_DE_ACORDAR, conferir);
  } catch (err) {
    console.error('Despertador: a neura-api não acordou:', err.message);
    marcar(60_000, acordar);
  }
}

function armar(proximo) {
  const falta = espera(proximo);
  if (falta === null) clearTimeout(relogio);
  else if (falta > UM_DIA) marcar(UM_DIA, () => armar(proximo));   // só refaz a conta, sem acordar ninguém
  else marcar(falta, acordar);
  return falta;
}

/** Pergunta a hora do próximo post e marca o relógio. Uma pergunta por vez; quem chega no meio faz perguntar de novo. */
function conferir() {
  if (conferindo) { deNovo = true; return conferindo; }
  conferindo = (async () => {
    try {
      const { proximo } = await neuraflow.chamar('GET', '/interno/wave/proximo', { tempo: 120_000 });
      return armar(proximo);
    } catch (err) {
      console.error('Despertador: não consegui a hora do próximo post:', err.message);
      marcar(DEPOIS_DE_ERRO, conferir);
      return undefined;
    } finally {
      conferindo = null;
      if (deNovo) { deNovo = false; mudou(); }
    }
  })();
  return conferindo;
}

/** Alguém mexeu num post pelo site: espera um instante (várias edições seguidas viram uma conferência). */
let aviso = null;
function mudou() {
  if (!env.TAREFAS) return;
  clearTimeout(aviso);
  aviso = setTimeout(conferir, 3_000);
  aviso.unref();
}

function parar() {
  clearTimeout(relogio);
  clearTimeout(aviso);
}

module.exports = { conferir, mudou, espera, parar };
