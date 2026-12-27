/**
 * NeuraBot → Canais: o chat no site do próprio cliente.
 * O cliente escolhe o site, a cor e a saudação, e copia uma linha de código. O arquivo que roda lá é public/widget.js.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { Copy, MessageCircle, RefreshCw } from 'lucide-react';
import { Button } from '../ui/Button';
import { Switch } from '../ui/Switch';
import { useToast } from '../../context/ToastContext';
import { useSound } from '../../context/SoundContext';
import { api } from '../../lib/api';
import type { ConfigWidget } from '../../lib/neuraflow';

/** O endereço fica fixo no domínio da NF: é ele que os sites dos clientes vão carregar. */
const codigo = (chave: string) => `<script src="https://neurafield.com.br/widget.js" data-chave="${chave}" defer></script>`;

export function ChatNoSite() {
  const toast = useToast();
  const { play } = useSound();
  const [w, setW] = useState<ConfigWidget | null>(null);
  const [sites, setSites] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  // O que está salvo no servidor: o código só aparece quando o chat está mesmo ligado
  const [ligado, setLigado] = useState(false);

  const receber = (novo: ConfigWidget) => { setW(novo); setSites(novo.dominios.join('\n')); setLigado(novo.ativo); };
  const carregar = () => { setErro(''); api.neuraflow.bot.widget().then(receber).catch((e: Error) => setErro(e.message)); };
  useEffect(carregar, []);

  if (erro) {
    return (
      <div className="panel"><h2>Chat no seu site</h2>
        <p className="card-text">{erro}</p>
        <div><Button variant="ghost" size="sm" onClick={carregar}>Tentar de novo</Button></div></div>
    );
  }
  if (!w) return <div className="skeleton" style={{ height: 260 }} />;

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    try {
      const novo = await api.neuraflow.bot.salvarWidget({ ativo: w.ativo, cor: w.cor, saudacao: w.saudacao.trim(),
        dominios: sites.split(/[\s,;]+/).filter(Boolean) });
      receber(novo); play('submit');
      toast(novo.ativo ? 'Chat ligado. Agora cole o código no seu site.' : 'Chat desligado.', 'success');
    } catch (err) { play('error'); toast((err as Error).message, 'error'); } finally { setSalvando(false); }
  };

  const copiar = (texto: string, aviso: string) => navigator.clipboard.writeText(texto)
    .then(() => toast(aviso, 'success')).catch(() => toast('Não consegui copiar. Selecione o texto e copie.', 'error'));

  const trocar = async () => {
    if (!confirm('O código que está no seu site para de funcionar na hora e você precisa colar o novo. Continuar?')) return;
    try { receber(await api.neuraflow.bot.novaChaveWidget()); toast('Código novo criado. Cole no seu site.', 'success'); }
    catch (err) { toast((err as Error).message, 'error'); }
  };

  const linha = w.chave ? codigo(w.chave) : '';
  const recado = `Oi! Pode colocar o chat do NeuraBot no nosso site? É só colar esta linha antes de </body>, em todas as páginas:\n\n${linha}`;

  return (
    <form className="panel" onSubmit={salvar}>
      <div className="row-between" style={{ alignItems: 'flex-start', gap: 16 }}>
        <div><h2>Chat no seu site</h2>
          <p className="card-text">Um botão de conversa no canto da página. Quem entra no seu site pergunta e o NeuraBot responde na hora.</p></div>
        <Switch label="Chat no site" checked={w.ativo} onChange={(ativo) => setW({ ...w, ativo })} />
      </div>

      <div className="widget-config">
        <div className="widget-campos">
          <div className="field"><label htmlFor="wd-sites">Endereço do seu site</label>
            <textarea id="wd-sites" className="textarea" rows={2} required={w.ativo} value={sites} onChange={(e) => setSites(e.target.value)}
              placeholder="padaria.com.br" autoCapitalize="none" spellCheck={false} />
            <span className="field-hint">O chat só funciona nesses endereços. Se tiver mais de um, coloque um por linha.</span></div>
          <div className="field"><label htmlFor="wd-ola">Primeira mensagem</label>
            <input id="wd-ola" className="input" maxLength={200} value={w.saudacao} onChange={(e) => setW({ ...w, saudacao: e.target.value })}
              placeholder="Oi! Como posso ajudar?" /></div>
          <div className="field"><label htmlFor="wd-cor">Cor</label>
            <div className="row" style={{ gap: 10 }}>
              <input id="wd-cor" type="color" className="widget-cor" value={w.cor} onChange={(e) => setW({ ...w, cor: e.target.value })} />
              <span className="mono" style={{ fontSize: 13 }}>{w.cor}</span></div></div>
        </div>
        <Previa cor={w.cor} saudacao={w.saudacao} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Button type="submit" loading={salvando}>Salvar chat</Button></div>

      {ligado && linha && (
        <div className="widget-codigo">
          <h3>Coloque no seu site</h3>
          <p className="card-text">Cole esta linha antes de <span className="code">&lt;/body&gt;</span>. No WordPress, Wix e outros,
            use a área de “código personalizado” ou “scripts”.</p>
          <code className="widget-linha">{linha}</code>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <Button size="sm" onClick={() => copiar(linha, 'Código copiado.')}><Copy className="icon" />Copiar código</Button>
            <Button size="sm" variant="ghost" onClick={() => copiar(recado, 'Mensagem copiada. Mande para quem cuida do seu site.')}>
              Copiar mensagem para quem cuida do site</Button>
            <Button size="sm" variant="text" onClick={trocar}><RefreshCw className="icon" />Trocar código</Button>
          </div>
        </div>
      )}
    </form>
  );
}

/** Amostra de como fica no site (a cor e a saudação mudam na hora). */
function Previa({ cor, saudacao }: { cor: string; saudacao: string }) {
  const sobre = contraste(cor);
  return (
    <div className="widget-previa" aria-hidden>
      <div className="widget-previa-site"><i /><i /><i /></div>
      <div className="widget-previa-janela">
        <div style={{ background: cor, color: sobre }}>Seu negócio</div>
        <p>{saudacao || 'Oi! Como posso ajudar?'}</p>
      </div>
      <span className="widget-previa-botao" style={{ background: cor, color: sobre }}><MessageCircle className="icon" /></span>
    </div>
  );
}

/** Preto ou branco, o que ler melhor sobre a cor (a mesma conta do widget.js). */
function contraste(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luz = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (luz + 0.05) >= (luz + 0.05) / 0.0555 ? '#ffffff' : '#111114';
}
