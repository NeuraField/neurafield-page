/** Serviços: a equipe configura o NeuraBot ou faz o site do cliente. O pedido vira um chamado no Painel da NF. */
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck, Globe, Send, Settings2, Wrench } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Reveal, Stagger, StaggerItem } from '../components/ui/Reveal';
import { useAuth } from '../context/AuthContext';
import { useSound } from '../context/SoundContext';
import { api } from '../lib/api';

const SERVICOS = [
  { id: 'configuracao', icon: Settings2, nome: 'Configuração pronta', texto: 'A gente conversa com você, escreve o que o atendente precisa saber, conecta ao seu site ou Telegram e testa junto.',
    inclui: ['Informações do negócio organizadas', 'NeuraBot ligado e testado', 'Uma conversa para você aprender a usar'] },
  { id: 'site', icon: Globe, nome: 'Site para o seu negócio', texto: 'Uma página bonita e rápida, que funciona no celular, com o que você vende e como falar com você.',
    inclui: ['Textos e fotos no lugar certo', 'Endereço próprio (.com.br)', 'NeuraBot atendendo dentro dele, se quiser'] },
  { id: 'medida', icon: Wrench, nome: 'Algo sob medida', texto: 'Uma planilha que se atualiza sozinha, um relatório toda semana, um processo que hoje é feito na mão.',
    inclui: ['Você conta como faz hoje', 'A gente diz o que dá para automatizar', 'Orçamento antes de começar'] },
] as const;
type Servico = (typeof SERVICOS)[number]['id'];

const VAZIO = { nome: '', negocio: '', email: '', telefone: '', mensagem: '' };

export default function Servicos() {
  const { user } = useAuth();
  const { play } = useSound();
  const [servico, setServico] = useState<Servico>('configuracao');
  const [f, setF] = useState(() => ({ ...VAZIO, nome: user?.nome ?? '', email: user?.email ?? '' }));
  const [enviando, setEnviando] = useState(false);
  const [pronto, setPronto] = useState(false);
  const [erro, setErro] = useState('');
  const set = (k: keyof typeof VAZIO) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  const pedir = (id: Servico) => { setServico(id); document.getElementById('pedido')?.scrollIntoView({ behavior: 'smooth' }); };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setErro(''); setEnviando(true);
    try {
      await api.suporte.chamado({
        conversaId: crypto.randomUUID(), email: f.email.trim(),
        mensagem: [`Pedido de serviço: ${SERVICOS.find((s) => s.id === servico)!.nome}`, `Nome: ${f.nome.trim()}`, `Negócio: ${f.negocio.trim()}`,
          `Telefone: ${f.telefone.trim() || 'não informado'}`, '', f.mensagem.trim()].join('\n'),
      });
      play('submit'); setPronto(true);
    } catch (err) {
      play('error'); setErro((err as Error).message);
    } finally { setEnviando(false); }
  };

  return (
    <div className="content hub pag">
      <header className="pag-topo">
        <Reveal className="sec-head">
          <p className="eyebrow">Serviços</p>
          <h1 className="pag-titulo">Sem tempo? <span className="gradient-text">A gente faz para você.</span></h1>
          <p className="sec-lead">Você cuida do negócio e a equipe da NeuraField deixa a tecnologia pronta. Conte o que precisa e receba
            um orçamento: nada é cobrado antes de você aprovar.</p>
        </Reveal>
      </header>

      <Stagger className="prod-grid">
        {SERVICOS.map((s) => (
          <StaggerItem key={s.id} className="prod-card">
            <s.icon className="prod-icon" aria-hidden />
            <h2 className="prod-nome">{s.nome}</h2>
            <p className="prod-texto">{s.texto}</p>
            <ul className="prod-lista">{s.inclui.map((i) => <li key={i}><CircleCheck className="icon icon-sm" aria-hidden />{i}</li>)}</ul>
            <div className="prod-pe"><Button variant="outline" size="sm" onClick={() => pedir(s.id)}>Pedir orçamento</Button></div>
          </StaggerItem>
        ))}
      </Stagger>

      <Reveal>
        <section className="pag-form" id="pedido" style={{ scrollMarginTop: 'calc(var(--topbar-h) + 24px)' }}>
          <div className="sec-head">
            <p className="eyebrow">Pedido de orçamento</p>
            <h2>Conte o que <span className="gradient-text">você precisa.</span></h2>
            <p className="sec-lead">Sem compromisso. A equipe lê o pedido e responde no seu e-mail com o que dá para fazer, o prazo e o valor.</p>
          </div>
          {pronto ? (
            <div className="servico-pronto" role="status">
              <CircleCheck className="icon icon-lg" aria-hidden />
              <h3>Pedido enviado!</h3>
              <p>A equipe vai responder em <b>{f.email}</b>. Enquanto isso, dá para conhecer as ferramentas.</p>
              <div className="hero-actions">
                <Button to="/neurabot">Conhecer o NeuraBot</Button>
                <Button variant="ghost" onClick={() => { setPronto(false); setF((x) => ({ ...x, mensagem: '' })); }}>Fazer outro pedido</Button>
              </div>
            </div>
          ) : (
            <form onSubmit={enviar} className="form-parceiro">
              {erro && <div className="notice notice-error" role="alert"><p>{erro}</p></div>}
              <fieldset className="servico-opcoes">
                <legend>O que você quer?</legend>
                {SERVICOS.map((s) => (
                  <label key={s.id} className="check-row"><input type="radio" name="servico" checked={servico === s.id} onChange={() => setServico(s.id)} />{s.nome}</label>
                ))}
              </fieldset>
              <div className="form-grid">
                <div className="field"><label htmlFor="s-nome">Seu nome</label>
                  <input id="s-nome" className="input" required minLength={2} maxLength={80} autoComplete="name" value={f.nome} onChange={set('nome')} /></div>
                <div className="field"><label htmlFor="s-negocio">Nome do negócio</label>
                  <input id="s-negocio" className="input" required minLength={2} maxLength={120} autoComplete="organization" value={f.negocio} onChange={set('negocio')} /></div>
                <div className="field"><label htmlFor="s-email">E-mail para a resposta</label>
                  <input id="s-email" className="input" type="email" required maxLength={254} autoComplete="email" value={f.email} onChange={set('email')} /></div>
                <div className="field"><label htmlFor="s-tel">WhatsApp <span className="card-text">(opcional)</span></label>
                  <input id="s-tel" className="input" type="tel" maxLength={25} autoComplete="tel" placeholder="(11) 98888-7777" value={f.telefone} onChange={set('telefone')} /></div>
              </div>
              <div className="field"><label htmlFor="s-msg">O que você faz e o que gostaria de resolver?</label>
                <textarea id="s-msg" className="textarea" rows={4} required minLength={10} maxLength={2000}
                  placeholder="Ex.: tenho um salão e perco clientes porque demoro para responder no fim de semana" value={f.mensagem} onChange={set('mensagem')} /></div>
              <p className="card-text" style={{ fontSize: 13 }}>Usamos esses dados só para responder o pedido (<Link className="link" to="/privacidade">Política de Privacidade</Link>).</p>
              <Button type="submit" size="lg" loading={enviando}><Send className="icon" />Pedir orçamento</Button>
            </form>
          )}
        </section>
      </Reveal>
    </div>
  );
}
