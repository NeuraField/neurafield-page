/**
 * Formulário de pagamento do Mercado Pago dentro do site (Payment Brick).
 *
 * O SDK oficial (sdk.mercadopago.com/js/v2) desenha os campos do cartão em iframes do próprio
 * Mercado Pago: o número do cartão nunca passa pelo nosso site nem pela nossa API. Ao enviar,
 * o Brick devolve um `token` e os dados do pagador, que mandamos para POST /pedidos/:id/pagar.
 *
 * Precisa só da chave PÚBLICA (MP_PUBLIC_KEY no backend, lida em GET /pagamentos/config).
 */

interface BrickController { unmount: () => void }
interface Bricks { create: (tipo: 'payment', container: string, opcoes: unknown) => Promise<BrickController> }
interface MercadoPagoSDK { bricks: () => Bricks }
declare global {
  interface Window { MercadoPago?: new (publicKey: string, opcoes?: { locale?: string }) => MercadoPagoSDK }
}

const SDK = 'https://sdk.mercadopago.com/js/v2';
let carregando: Promise<void> | null = null;

function carregarSdk(): Promise<void> {
  if (window.MercadoPago) return Promise.resolve();
  carregando ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SDK;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { carregando = null; reject(new Error('Não foi possível carregar o formulário do Mercado Pago.')); };
    document.head.appendChild(s);
  });
  return carregando;
}

export interface DadosBrick {
  payment_method_id: string;
  token?: string;
  issuer_id?: string | number;
  installments?: number;
  payer: { email: string; [k: string]: unknown };
}

interface Opcoes {
  publicKey: string;
  container: string;
  valor: number;              // em reais (só para exibir; o backend cobra o valor do pedido)
  email: string;
  preferenceId?: string | null;
  /** Assinatura: só cartão de crédito, à vista (o Mercado Pago cobra o mesmo cartão a cada ciclo). */
  soCartao?: boolean;
  tema: 'default' | 'dark' | 'flat';
  onPronto: () => void;
  onEnviar: (dados: DadosBrick) => Promise<void>;
  onErro: (mensagem: string) => void;
}

export async function montarPagamento(o: Opcoes): Promise<BrickController> {
  await carregarSdk();
  const mp = new window.MercadoPago!(o.publicKey, { locale: 'pt-BR' });
  return mp.bricks().create('payment', o.container, {
    initialization: {
      amount: o.valor,
      payer: { email: o.email },
      ...(o.preferenceId ? { preferenceId: o.preferenceId } : {}),
    },
    customization: {
      paymentMethods: o.soCartao
        ? { creditCard: 'all', maxInstallments: 1 }
        : {
          creditCard: 'all', debitCard: 'all', bankTransfer: 'all', ticket: 'all', maxInstallments: 12,
          ...(o.preferenceId ? { mercadoPago: 'all' } : {}),
        },
      visual: {
        style: {
          theme: o.tema,
          customVariables: { borderRadiusMedium: '10px', borderRadiusLarge: '14px', formPadding: '0px' },
        },
      },
    },
    callbacks: {
      onReady: o.onPronto,
      // O Brick espera uma Promise: enquanto ela não termina, o botão fica "carregando".
      onSubmit: ({ formData }: { formData: DadosBrick }) => o.onEnviar(formData),
      onError: (e: { message?: string; type?: string }) => {
        // Erros de digitação aparecem no próprio formulário; aqui só os que impedem de continuar.
        if (e?.type === 'critical') o.onErro(e.message || 'O formulário de pagamento teve um problema.');
      },
    },
  });
}

/** Mensagem clara para o cliente a partir do status_detail do Mercado Pago. */
export function motivoRecusa(detalhe: string): string {
  const m: Record<string, string> = {
    cc_rejected_insufficient_amount: 'Saldo ou limite insuficiente no cartão.',
    cc_rejected_bad_filled_security_code: 'O código de segurança (CVV) não confere.',
    cc_rejected_bad_filled_date: 'A data de validade não confere.',
    cc_rejected_bad_filled_other: 'Algum dado do cartão não confere. Revise e tente de novo.',
    cc_rejected_call_for_authorize: 'O banco pediu para você autorizar este pagamento. Ligue para o banco e tente de novo.',
    cc_rejected_card_disabled: 'O cartão está bloqueado. Fale com o banco ou use outro cartão.',
    cc_rejected_duplicated_payment: 'Já existe um pagamento igual a este. Confira seus pedidos.',
    cc_rejected_high_risk: 'O pagamento foi recusado por segurança. Tente outro cartão ou o Pix.',
    cc_rejected_max_attempts: 'Muitas tentativas com este cartão. Use outro cartão ou o Pix.',
  };
  return m[detalhe] || 'O pagamento não foi aprovado. Tente outro cartão ou o Pix.';
}
