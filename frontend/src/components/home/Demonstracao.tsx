/**
 * O que cada produto faz, mostrado numa cena com um negócio fictício (a "Padaria Exemplo", com a cor dela).
 * É só ilustração (não chama a API) e a legenda avisa: nada aqui é cliente ou número real.
 */
import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotionConfig } from 'motion/react';
import { TriangleAlert } from 'lucide-react';

export type Cena = 'bot' | 'sheet' | 'wave';

const CONVERSA: { de: 'cliente' | 'bot'; texto: string }[] = [
  { de: 'cliente', texto: 'Oi! Vocês fazem bolo pra sábado?' },
  { de: 'bot', texto: 'Oi! Fazemos sim. O de chocolate de 1 kg sai por R$\u00a045,00 e precisa ser pedido com 24 h de antecedência.' },
  { de: 'cliente', texto: 'Dá pra escrever um nome em cima?' },
  { de: 'bot', texto: 'Dá, sem custo. Quer que eu avise a Carla para fechar o pedido?' },
];

const CARDAPIO = [['Pão francês (kg)', 'R$ 18,00'], ['Bolo (kg)', 'R$ 45,00'], ['Sonho', 'R$ 5,00']];

/** Os alertas são os que a NeuraSheet dá para estas linhas (neuraflow: mod_actions/profile.py): por coluna, sem apontar a linha. */
const LINHAS: { linha: number; data: string; produto: string; qtd: string; valor: string; erro?: 'data' | 'qtd' }[] = [
  { linha: 2, data: '01/12/2026', produto: 'Pão francês', qtd: '320', valor: 'R$ 288,00' },
  { linha: 3, data: '2026-12-01', produto: 'Bolo de chocolate', qtd: '14', valor: 'R$ 630,00', erro: 'data' },
  { linha: 4, data: '02/12/2026', produto: 'Café coado', qtd: '', valor: 'R$ 212,00', erro: 'qtd' },
  { linha: 5, data: '02/12/2026', produto: 'Sonho', qtd: '46', valor: 'R$ 230,00' },
];
const ALERTAS = [['Data', 'datas em formatos misturados'], ['Qtd.', '1 célula vazia']];

const ARTES = [
  { titulo: 'Bolo de aniversário', texto: 'Feito no dia, do seu jeito.' },
  { titulo: 'Escolha o sabor', texto: 'Chocolate, morango ou doce de leite.' },
  { titulo: 'Peça até quinta', texto: 'E retire no sábado de manhã.' },
];

/** Sem legenda, a página precisa dizer perto dali que o negócio do exemplo é fictício. */
export function Demonstracao({ produto, legenda = true }: { produto: Cena; legenda?: boolean }) {
  return (
    <figure className="demo" aria-label={legenda ? undefined : 'Exemplo com um negócio fictício'}>
      <div className={`demo-cena demo-${produto}`}>
        {produto === 'bot' && <Bot />}
        {produto === 'sheet' && <Sheet />}
        {produto === 'wave' && <Wave />}
      </div>
      {legenda && <figcaption>Exemplo com um negócio fictício.</figcaption>}
    </figure>
  );
}

/** O chat no site do cliente (as cores e o cabeçalho são os do chat de verdade, public/widget.js).
    As mensagens chegam uma a uma, uma vez só, quando a cena aparece na tela. */
function Bot() {
  const parado = useReducedMotionConfig();   // vale a preferência do site e a do aparelho
  const janela = useRef<HTMLDivElement>(null);
  const naTela = useInView(janela, { once: true, amount: 0.5 });
  const [visiveis, setVisiveis] = useState(parado ? CONVERSA.length : 1);
  useEffect(() => {
    if (!naTela || visiveis >= CONVERSA.length) return;
    const t = setTimeout(() => setVisiveis((v) => v + 1), CONVERSA[visiveis].de === 'bot' ? 1500 : 1100);
    return () => clearTimeout(t);
  }, [naTela, visiveis]);
  return (
    <>
      <div className="demo-site" aria-hidden>
        <p className="demo-site-topo"><b>Padaria Exemplo</b><span>Fechado agora. Abre às 6h.</span></p>
        <p className="demo-site-chamada">Pão quente às 6h e às 16h</p>
        <ul>{CARDAPIO.map(([nome, preco]) => <li key={nome}>{nome}<b>{preco}</b></li>)}</ul>
      </div>
      <div className="demo-chat" ref={janela}>
        <p className="demo-chat-topo"><b>Padaria Exemplo</b><span>Lia, atendente virtual</span></p>
        <div className="demo-msgs">
          {CONVERSA.map((m, i) => (
            <p key={m.texto} className={`demo-msg is-${m.de}${i < visiveis ? '' : i === visiveis && m.de === 'bot' ? ' is-digitando' : ' is-oculta'}`}>
              <span><span className="sr-only">{m.de === 'bot' ? 'NeuraBot: ' : 'Cliente: '}</span>{m.texto}</span>
            </p>
          ))}
        </div>
      </div>
    </>
  );
}

function Sheet() {
  return (
    <>
      <div className="demo-planilha">
        <p className="demo-arquivo">vendas-dezembro.xlsx</p>
        <table>
          <thead><tr><th scope="col"><span className="sr-only">Linha</span></th><th scope="col">Data</th><th scope="col">Produto</th><th scope="col">Qtd.</th><th scope="col">Total</th></tr></thead>
          <tbody>
            {LINHAS.map((l) => (
              <tr key={l.linha}><td>{l.linha}</td><td className={l.erro === 'data' ? 'com-erro' : undefined}>{l.data}</td><th scope="row">{l.produto}</th>
                <td className={l.erro === 'qtd' ? 'com-erro' : undefined}>{l.qtd || <span className="sr-only">vazia</span>}</td><td>{l.valor}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="demo-achados">
        <p><b>{ALERTAS.length} alertas</b></p>
        <ul>{ALERTAS.map(([onde, oque]) => <li key={onde}><TriangleAlert className="icon" aria-hidden /><span><b>{onde}:</b> {oque}</span></li>)}</ul>
      </div>
    </>
  );
}

/** Mesmo desenho das artes de verdade (lib/arte.ts): primeira e última na cor da marca, miolo branco com a faixa. */
function Wave() {
  return (
    <>
      <ul className="demo-artes">
        {ARTES.map((a, i) => (
          <li key={a.titulo} className={`demo-arte${i === 0 || i === ARTES.length - 1 ? ' is-cheia' : ''}`}><div>
            <b>{a.titulo}</b><p>{a.texto}</p>
            <small aria-hidden>Padaria Exemplo<span>{ARTES.map((x, n) => <i key={x.titulo} className={n === i ? 'is-atual' : undefined} />)}</span></small>
          </div></li>
        ))}
      </ul>
      <p className="demo-legenda"><b>Legenda</b> Sábado tem festa? A gente faz o bolo. Encomende até quinta e escolha o sabor. <span>#padariaexemplo #bolodeaniversario #encomendas</span></p>
    </>
  );
}
