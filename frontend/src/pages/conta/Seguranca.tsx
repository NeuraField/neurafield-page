import { useState } from 'react';
import { Fingerprint, Lock, Monitor, Smartphone } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Reveal } from '../../components/ui/Reveal';
import { Switch } from '../../components/ui/Switch';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

/**
 * 2FA e passkeys ainda são simulados aqui. Fluxos reais (TODO backend):
 *   - 2FA: POST /seguranca/2fa/iniciar → QR code (TOTP) → POST /seguranca/2fa/confirmar
 *   - Passkeys: WebAuthn (navigator.credentials.create) + /seguranca/passkeys
 */
export default function Seguranca() {
  const { user } = useAuth();
  const toast = useToast();
  const [auth, setAuth] = useState({ twofa: Boolean(user?.twoFactorAtivo), passkey: false });
  const [priv, setPriv] = useState({ alertas: true, publico: false, cookies: true, marketing: false });

  const score = 2 + Number(auth.twofa) + Number(auth.passkey);
  const nivel = ['Baixo', 'Baixo', 'Médio', 'Bom', 'Excelente'][score];

  return (
    <div className="content narrow">
      <Reveal><h1 className="h1-settings">Privacidade e segurança</h1>
        <p className="card-text" style={{ fontSize: 15, marginTop: 6 }}>Proteja sua conta e controle como seus dados são usados.</p></Reveal>

      <Reveal className="cta-band" style={{ padding: '24px 28px', justifyContent: 'flex-start' }}>
        <div className="score-ring" style={{ ['--deg' as string]: `${score * 90}deg` }}><b>{score}/4</b></div>
        <div style={{ flex: '1 1 260px' }}><h2 className="card-title">Nível de proteção: {nivel}</h2>
          <p className="card-text">Ative a verificação em duas etapas e uma chave de acesso para deixar sua conta mais segura.</p></div>
      </Reveal>

      <Reveal className="panel" style={{ gap: 0, paddingTop: 6, paddingBottom: 6 }}>
        {([['twofa', Lock, 'Verificação em duas etapas (2FA)', 'Além da senha, peça um código do app autenticador a cada login.'],
          ['passkey', Fingerprint, 'Chaves de acesso (passkeys)', 'Entre com a digital, o rosto ou o PIN do seu dispositivo, sem digitar senha.']] as const)
          .map(([k, Icon, t, d]) => (
            <div key={k} className="setting-row" style={{ flexWrap: 'wrap', padding: '20px 0' }}>
              <span className="icon-tile"><Icon className="icon" /></span>
              <div className="txt" style={{ flex: '1 1 240px' }}>
                <strong>{t} <span className={`tag ${auth[k] ? 'tag-green' : 'tag-warn'}`}>{auth[k] ? 'Ativada' : 'Desativada'}</span></strong>
                <span>{d}</span></div>
              <Button variant={auth[k] ? 'ghost' : 'primary'} onClick={() => {
                setAuth((a) => ({ ...a, [k]: !a[k] }));
                toast('Simulação: o fluxo real será ligado ao backend.');
              }}>{auth[k] ? 'Gerenciar' : 'Ativar'}</Button>
            </div>
          ))}
      </Reveal>

      <Reveal className="panel">
        <div className="row-between"><h2>Sessões ativas</h2>
          <Button variant="danger" size="sm" onClick={() => toast('Outras sessões encerradas (simulação).')}>Encerrar as outras sessões</Button></div>
        <ul style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <li className="list-row"><Monitor className="icon" /><div style={{ flex: '1 1 200px' }}><strong>Navegador no computador</strong>
            <div className="card-text" style={{ fontSize: 12.5 }}>[Cidade, País] · Agora</div></div><span className="tag tag-green">Este dispositivo</span></li>
          <li className="list-row"><Smartphone className="icon" /><div style={{ flex: '1 1 200px' }}><strong>Celular</strong>
            <div className="card-text" style={{ fontSize: 12.5 }}>[Cidade, País] · Há 2 horas</div></div><Button variant="ghost" size="sm">Encerrar</Button></li>
        </ul>
      </Reveal>

      <Reveal className="panel" style={{ gap: 0 }}>
        <h2 style={{ marginBottom: 6 }}>Privacidade</h2>
        {([['alertas', 'Alertas de login', 'Avise por e-mail quando houver um acesso novo'],
          ['publico', 'Perfil público', 'Outros usuários podem ver seu nome e foto'],
          ['cookies', 'Cookies de desempenho', 'Ajudam a manter o site rápido e estável'],
          ['marketing', 'Comunicações de marketing', 'Novidades e ofertas da NeuraField']] as const).map(([k, t, d]) => (
          <div key={k} className="setting-row"><div className="txt"><strong>{t}</strong><span>{d}</span></div>
            <Switch label={t} checked={priv[k]} onChange={(v) => setPriv((p) => ({ ...p, [k]: v }))} /></div>
        ))}
      </Reveal>

      <div className="cards-grid">
        <Reveal className="card"><h2 className="card-title" style={{ fontSize: 18 }}>Baixar meus dados</h2>
          <p className="card-text" style={{ flex: 1 }}>Receba por e-mail uma cópia de todas as informações da sua conta.</p>
          <Button variant="ghost" style={{ alignSelf: 'flex-start' }} onClick={() => toast('Pedido registrado (simulação).')}>Solicitar cópia</Button></Reveal>
        <Reveal className="card" delay={0.05}><h2 className="card-title" style={{ fontSize: 18 }}>Histórico de acessos</h2>
          <p className="card-text" style={{ flex: 1 }}>Veja quando e de onde sua conta foi acessada nos últimos 90 dias.</p>
          <Button variant="ghost" style={{ alignSelf: 'flex-start' }}>Ver histórico</Button></Reveal>
      </div>
    </div>
  );
}
