/**
 * Demonstração do topo da página inicial: o que cada produto faz, dentro de uma loja fictícia com toldo e tudo.
 * É só ilustração (não chama a API). O aviso "Exemplo" fica sempre à vista: nada aqui é cliente ou número real.
 */
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CalendarClock, FileSpreadsheet, Megaphone, MessageCircle, Moon, TriangleAlert, UserRound, type LucideIcon } from 'lucide-react';

type Cena = 'bot' | 'sheet' | 'wave';
const CENAS: { id: Cena; nome: string; faz: string; icon: LucideIcon }[] = [
  { id: 'bot', nome: 'NeuraBot', faz: 'atende', icon: MessageCircle },
  { id: 'sheet', nome: 'NeuraSheet', faz: 'organiza', icon: FileSpreadsheet },
  { id: 'wave', nome: 'NeuraWave', faz: 'divulga', icon: Megaphone },
];

const CONVERSA: { de: 'cliente' | 'bot'; texto: string }[] = [
  { de: 'cliente', texto: 'Oi! Vocês fazem bolo pra sábado?' },
  { de: 'bot', texto: 'Oi! Fazemos sim. O de chocolate de 1 kg sai por R$\u00a045,00 e precisa ser pedido com 24 h de antecedência.' },
  { de: 'cliente', texto: 'Dá pra escrever um nome em cima?' },
  { de: 'bot', texto: 'Dá, sem custo. Quer que eu chame a Carla para fechar o pedido?' },
];

const LINHAS: { produto: string; qtd: string; valor: string; erro?: string }[] = [
  { produto: 'Pão francês', qtd: '320', valor: 'R$ 288,00' },
  { produto: 'Bolo de chocolate', qtd: '14', valor: 'R$ 630,00' },
  { produto: 'Café coado', qtd: '', valor: 'R$ 212,00', erro: 'Quantidade vazia' },
  { produto: 'Sonho', qtd: '46', valor: 'R$ 230,00' },
];

/** `so`: mostra um produto só, sem as abas (página do produto). */
export function Demonstracao({ so }: { so?: Cena }) {
  const [aba, setCena] = useState<Cena>('bot');
  const cena = so ?? aba;
  return (
    <figure className="demo">
      {!so && <div className="demo-abas" role="tablist" aria-label="Exemplos dos produtos">
        {CENAS.map((c) => (
          <button key={c.id} type="button" role="tab" id={`demo-aba-${c.id}`} aria-controls="demo-cena" aria-selected={cena === c.id}
            className="demo-aba" onClick={() => setCena(c.id)}>
            <c.icon className="icon" aria-hidden /><span><b>{c.nome}</b> <small>{c.faz}</small></span>
          </button>
        ))}
      </div>}
      <div className="toldo" aria-hidden />
      <div className="demo-cena" id="demo-cena" {...(so ? {} : { role: 'tabpanel', 'aria-labelledby': `demo-aba-${cena}` })}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={cena} className="demo-quadro" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            {cena === 'bot' && <Bot />}
            {cena === 'sheet' && <Sheet />}
            {cena === 'wave' && <Wave />}
          </motion.div>
        </AnimatePresence>
      </div>
      <figcaption>Exemplo com um negócio fictício.</figcaption>
    </figure>
  );
}

/** Mensagens chegando uma a uma. Com animações reduzidas, a conversa já aparece inteira. */
function Bot() {
  const parado = useReducedMotion();
  const [visiveis, setVisiveis] = useState(parado ? CONVERSA.length : 1);
  useEffect(() => {
    if (visiveis >= CONVERSA.length) return;
    const t = setTimeout(() => setVisiveis((v) => v + 1), CONVERSA[visiveis].de === 'bot' ? 1500 : 1100);
    return () => clearTimeout(t);
  }, [visiveis]);
  const digitando = visiveis < CONVERSA.length && CONVERSA[visiveis].de === 'bot';
  return (
    <div className="demo-chat">
      <div className="demo-topo"><strong>Padaria Exemplo</strong><small className="demo-placa"><Moon className="icon" aria-hidden />Loja fechada, 22h47</small></div>
      <div className="demo-msgs">
        {CONVERSA.slice(0, visiveis).map((m) => (
          <motion.p key={m.texto} className={`demo-msg is-${m.de}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            <span className="sr-only">{m.de === 'bot' ? 'NeuraBot: ' : 'Cliente: '}</span>{m.texto}</motion.p>
        ))}
        {digitando && <p className="demo-msg is-bot demo-pontos" aria-hidden><i /><i /><i /></p>}
      </div>
      <p className="demo-nota"><UserRound className="icon" aria-hidden />Quando o cliente pede uma pessoa, a conversa fica marcada para você.</p>
    </div>
  );
}

function Sheet() {
  return (
    <div className="demo-planilha">
      <div className="demo-topo"><strong>vendas-dezembro.xlsx</strong><small>4 de 212 linhas</small></div>
      <table>
        <thead><tr><th scope="col">Produto</th><th scope="col">Qtd.</th><th scope="col">Total</th></tr></thead>
        <tbody>
          {LINHAS.map((l) => (
            <tr key={l.produto} className={l.erro ? 'com-erro' : undefined}><th scope="row">{l.produto}</th>
              <td>{l.erro ? <span><TriangleAlert className="icon" aria-hidden />{l.erro}</span> : l.qtd}</td><td>{l.valor}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="demo-nota"><FileSpreadsheet className="icon" aria-hidden />A NeuraSheet aponta o que está errado e monta o relatório em Excel.</p>
    </div>
  );
}

function Wave() {
  return (
    <div className="demo-post">
      <div className="demo-topo"><strong>Post para o Instagram</strong><small>escrito pela Neura</small></div>
      <p className="demo-legenda">Sexta pede bolo de chocolate. Encomende até quinta às 18h e retire no sábado de manhã, com o nome de quem faz aniversário escrito em cima.</p>
      <p className="demo-tags">#padariadebairro #bolodechocolate #encomendas</p>
      <p className="demo-agenda"><CalendarClock className="icon" aria-hidden /><span><b>Quinta, 11h30</b><small>Só sai depois que você aprovar</small></span></p>
    </div>
  );
}
