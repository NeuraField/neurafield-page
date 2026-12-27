/**
 * Contato e redes sociais da NeuraField, mostrados no rodapé de todas as páginas.
 * Preencha com os endereços completos (ex.: 'https://instagram.com/neurafield'). O que ficar vazio não aparece.
 */
import { config } from './config';

export const CONTATO = {
  /** E-mail de contato. Vem do VITE_SUPPORT_EMAIL (Cloudflare → Workers → neurafield-page → Settings → Build → Variables) ou escreva aqui. */
  email: config.SUPPORT_EMAIL,
  /** WhatsApp no formato internacional, só números (ex.: '5511999999999'). Vira um link wa.me. */
  whatsapp: '',
  redes: [
    ['Instagram', ''],
    ['TikTok', ''],
    ['LinkedIn', ''],
    ['YouTube', ''],
    ['GitHub', ''],
  ] as [string, string][],
};
