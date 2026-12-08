/**
 * WhatsApp em um clique (Embedded Signup da Meta).
 * Abre a janela oficial do Facebook; o cliente entra, escolhe a empresa e o número, e pronto.
 * Nenhuma senha passa pela NeuraField.
 */
import { useEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { Button } from '../ui/Button';
import { api } from '../../lib/api';
import type { Canal } from '../../lib/neuraflow';

declare global {
  interface Window { FB?: any; fbAsyncInit?: () => void }
}

const VERSAO_SDK = 'v27.0';

function carregarSdk(appId: string): Promise<void> {
  if (window.FB) return Promise.resolve();
  return new Promise((resolve, reject) => {
    window.fbAsyncInit = () => {
      window.FB.init({ appId, autoLogAppEvents: true, xfbml: false, version: VERSAO_SDK });
      resolve();
    };
    const s = document.createElement('script');
    s.src = 'https://connect.facebook.net/pt_BR/sdk.js';
    s.async = true; s.defer = true; s.crossOrigin = 'anonymous';
    s.onerror = () => reject(new Error('Não foi possível abrir o login do Facebook. Desative o bloqueador de anúncios e tente de novo.'));
    document.body.appendChild(s);
  });
}

interface Props { appId: string; configId: string; onConectado: (c: Canal) => void; onErro: (m: string) => void }

export function ConectarWhatsApp({ appId, configId, onConectado, onErro }: Props) {
  const [abrindo, setAbrindo] = useState(false);
  const sessao = useRef<{ phone_number_id?: string; waba_id?: string; code?: string }>({});

  useEffect(() => {
    const ouvir = (e: MessageEvent) => {
      if (!e.origin.endsWith('facebook.com')) return;
      try {
        const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        if (d?.type !== 'WA_EMBEDDED_SIGNUP') return;
        if (d.event === 'FINISH') {
          sessao.current.phone_number_id = d.data?.phone_number_id;
          sessao.current.waba_id = d.data?.waba_id;
          void concluir();
        } else if (d.event === 'CANCEL') {
          setAbrindo(false);
        } else if (d.event === 'ERROR') {
          onErro(d.data?.error_message || 'A Meta não conseguiu concluir a conexão.');
          setAbrindo(false);
        }
      } catch { /* mensagens que não são da Meta */ }
    };
    window.addEventListener('message', ouvir);
    return () => window.removeEventListener('message', ouvir);
  });

  async function concluir() {
    const { code, phone_number_id, waba_id } = sessao.current;
    if (!code || !phone_number_id || !waba_id) return;   // espera as duas partes chegarem
    sessao.current = {};
    try {
      onConectado(await api.neuraflow.conectar.whatsapp({ code, phone_number_id, waba_id }));
    } catch (err) {
      onErro((err as Error).message);
    } finally {
      setAbrindo(false);
    }
  }

  async function abrir() {
    setAbrindo(true);
    try {
      await carregarSdk(appId);
      window.FB.login((r: any) => {
        const code = r?.authResponse?.code;
        if (!code) { setAbrindo(false); return; }
        sessao.current.code = code;
        void concluir();
      }, { config_id: configId, response_type: 'code', override_default_response_type: true, extras: { setup: {} } });
    } catch (err) {
      onErro((err as Error).message);
      setAbrindo(false);
    }
  }

  return <Button onClick={abrir} loading={abrindo}><MessageCircle className="icon" />Conectar WhatsApp</Button>;
}
