/**
 * Situação do banco, para a API saber responder sem consultar o banco (consultar à toa não deixa o Neon dormir
 * e gasta as horas grátis).
 *
 *   pronto   a migration terminou: as rotas podem usar o banco
 *   tentou   a primeira tentativa de migration já acabou (bem ou mal)
 */
const AVISAR_DEPOIS_DE = 10 * 60_000;      // banco fora há 10 minutos: avisa os donos por e-mail
const INTERVALO_AVISO = 6 * 60 * 60_000;   // no máximo um e-mail a cada 6 horas

const estado = { pronto: false, tentou: false, foraDesde: null, avisadoEm: 0 };

/** Uma consulta deu certo: o banco está no ar. */
estado.registrarSucesso = () => { estado.foraDesde = null; };

/** Uma consulta falhou por conexão. Se está assim há muito tempo, avisa os donos (só aqui a gente fica sabendo). */
estado.registrarFalha = (err, agora = Date.now()) => {
  estado.foraDesde ??= agora;
  if (agora - estado.foraDesde < AVISAR_DEPOIS_DE || agora - estado.avisadoEm < INTERVALO_AVISO) return false;
  estado.avisadoEm = agora;
  const minutos = Math.round((agora - estado.foraDesde) / 60_000);
  console.error(`🚨 Banco fora do ar há ${minutos} min: ${err.message}`);
  const env = require('../config/env');
  const email = require('../services/email.service');
  for (const para of env.ADMIN_EMAILS) email.enviarBancoFora(para, { minutos, motivo: err.message }).catch(() => {});
  return true;
};

module.exports = estado;
