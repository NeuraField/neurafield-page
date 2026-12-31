/**
 * Página inicial: o que os produtos fazem, como começar, quanto custam e em que condições. O institucional fica em /sobre.
 * Aqui só entra o que o sistema já faz hoje. Preços, desconto e dias de teste vêm do catálogo e de lib/config.ts.
 */
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Clock, Plus } from 'lucide-react';
import { Demonstracao, type Cena } from '../components/home/Demonstracao';
import { Depoimentos } from '../components/home/Depoimentos';
import { Orbit } from '../components/home/Orbit';
import { BotaoTeste, usePodeTestar } from '../components/loja/TesteGratis';
import { Button } from '../components/ui/Button';
import { SupportLink } from '../components/ui/SupportLink';
import { useAuth } from '../context/AuthContext';
import { usePrefs } from '../context/PrefsContext';
import { usePlans, useProducts } from '../hooks/useCatalog';
import { useDesconto } from '../hooks/useDesconto';
import { asset, config } from '../lib/config';
import { money } from '../lib/format';
import { VITRINE } from '../lib/vitrine';

const PASSOS = [
  ['Crie sua conta', `Confirme o e-mail e teste os três produtos por ${config.TESTE_DIAS} dias, sem cadastrar cartão.`],
  ['Conte sobre o seu negócio', 'Horários, preços, entrega, trocas. Escreva do seu jeito, como explicaria para um funcionário novo.'],
  ['Ligue e acompanhe', 'Coloque o atendente no seu site ou no Telegram e veja cada conversa no NeuraManager.'],
];

/** Condições reais da plataforma (as mesmas dos Termos de Uso, da Política de Privacidade e do suporte). */
const CONDICOES = [
  ['Pagamento', 'Pelo Mercado Pago: cartão com renovação automática ou, para um período só, Pix, boleto e cartão. Os dados do cartão não passam pelos nossos servidores.'],
  ['Cancelamento', 'Você mesmo cancela em Pedidos e pagamentos, sem multa. O acesso continua até o fim do período pago.'],
  ['Reembolso', 'Até 7 dias depois da compra, toque em Desistir no pedido. A cobrança para na hora e a nossa equipe devolve o valor pelo Mercado Pago.'],
  ['Seus dados', 'Você baixa os dados da conta, as planilhas e o que a IA lembra do seu negócio, e apaga lembranças e planilhas quando quiser. Se excluir a conta, o que está nos produtos sai junto.'],
  ['Cópias de segurança', 'Nos planos, uma por dia, guardada por 7 dias no Essencial e por 30 dias no Core. Nos produtos avulsos, você faz a cópia com um clique.'],
  ['Acesso à conta', 'Além da senha, você pode exigir um código do aplicativo no celular ou entrar com a digital ou o rosto.'],
];

const EMPRESA = [
  ['/sobre', 'Sobre a NeuraField', 'O que fazemos, no que acreditamos e para onde vamos.'],
  ['/neurapartners', 'Parceiros', 'Para empresas que querem crescer junto com a NF, com comissão por venda.'],
  ['/neuracollaborators', 'Colaboradores', 'Para quem quer indicar clientes e receber comissão, ou mandar ideias.'],
];

/** Respostas iguais às do suporte (backend/src/services/suporte.service.js) e ao que o sistema faz hoje. */
/** 300 e 1.000 respostas: créditos do NeuraBot em cada nível (neuraflow: servicos/planos.py) ÷ 4, como em ComparativoPlanos. */
const FAQ = [
  ['Funciona no meu WhatsApp?',
    'Ainda não: depende da aprovação da Meta, dona do aplicativo, e não temos data. Hoje o NeuraBot atende no chat do seu site e no Telegram. Se você não tem site, dá para usar só o Telegram.'],
  ['Preciso entender de tecnologia para usar?',
    'Não precisa saber programar. Você escreve sobre o seu negócio em textos simples, pelo NeuraManager. Para ligar o atendente, cola um trecho pronto no seu site ou, no painel, um código que o Telegram gera. O passo a passo está na tela.'],
  ['Como é o teste grátis e o que acontece quando ele acaba?',
    'Vale uma vez por pessoa e tem uma cota de IA menor que a do plano pago. Quando acaba, a IA pausa e nada do que você criou é apagado. Como ele não pede cartão, nenhuma cobrança acontece sozinha.'],
  ['O NeuraBot inventa resposta?',
    'Ele é orientado a usar só o que você escreveu e, quando não sabe, diz que vai confirmar com a equipe. Quando o cliente pede uma pessoa, você recebe um aviso: no Telegram, responde pelo painel; no chat do site, ele passa o contato que você cadastrou. Como toda IA, pode errar, e por isso as conversas ficam salvas para você conferir.'],
  ['Qual a diferença entre os planos?',
    'Os dois trazem os três produtos. No Essencial, o NeuraBot dá cerca de 300 respostas por mês; no Core, cerca de 1.000. No Core também cabem mais planilhas e posts, e o que um produto aprende sobre o seu negócio os outros usam.'],
  ['Funciona no celular?',
    'Sim. O site e o NeuraManager funcionam no navegador do celular, sem instalar nada.'],
  ['Como cancelo ou peço reembolso?',
    'Você cancela a assinatura em Pedidos e pagamentos, a qualquer hora. Até 7 dias depois da compra, o botão Desistir, no mesmo lugar, para a cobrança e pede o dinheiro de volta.'],
];

export default function Hub() {
  const { user } = useAuth();
  const { data: produtos } = useProducts();
  const { data: planos } = usePlans();
  const podeTestar = usePodeTestar();
  const desconto = useDesconto();
  const foto = usePrefs().prefs.theme === 'light' ? 'claro' : 'escuro';
  const preco = (slug: string) => produtos?.find((p) => p.slug === slug)?.preco;
  const avulsos = VITRINE.flatMap((v) => preco(v.slug) ?? []);
  const separados = avulsos.reduce((s, p) => s + p, 0);

  /** O botão principal: testar (quem pode), abrir o painel (quem já tem produto) ou ver os planos. */
  const principal = podeTestar ? <BotaoTeste size="lg" />
    : user?.temAcessoManager ? <Button size="lg" to="/neuramanager">Abrir o NeuraManager</Button>
      : <Button size="lg" to="/planos">Escolher um plano</Button>;

  return (
    <div className="inicio">
      <section className="ini-topo">
        <div className="ini-texto">
          <h1>Atendimento, planilhas e posts do seu negócio num sistema só</h1>
          <p className="ini-lead">
            A NeuraField responde seus clientes no site e no Telegram, confere suas planilhas e prepara os posts das suas redes.
            Você acompanha e corrige tudo pelo computador ou pelo celular.
          </p>
          <div className="ini-acoes">{principal}<Button size="lg" variant="ghost" to="/planos">Ver planos e preços</Button></div>
          {avulsos.length > 0 && <p className="ini-nota">
            {podeTestar ? 'Sem cartão. Depois do teste, a' : 'A'} partir de {money(Math.min(...avulsos))} por mês.</p>}
        </div>
        <Orbit />
      </section>

      <section className="ini-sec" id="produtos">
        <header className="ini-cab">
          <h2>Três produtos, juntos ou separados</h2>
          <p>Cada um cuida de uma parte do dia. Assine só o que precisa e some os outros quando quiser. Os exemplos são de uma padaria fictícia.</p>
        </header>
        {VITRINE.map((p) => (
          <article key={p.slug} className="ini-produto" style={{ '--cor': p.cor } as CSSProperties}>
            <div>
              <p className="ini-produto-nome">Neura{p.sufixo}</p>
              <h3>{p.titulo}</h3>
              <p>{p.texto}</p>
              <ul className="ini-pontos">{p.pontos.map((x) => <li key={x}>{x}</li>)}</ul>
              {p.aviso && <p className="prod-aviso"><Clock className="icon" aria-hidden />{p.aviso}</p>}
              <p className="ini-produto-pe">
                {preco(p.slug) && <span><b>{money(preco(p.slug)!)}</b> por mês</span>}
                <Link className="ini-link" to={`/${p.slug}`}>Conhecer {p.artigo} Neura{p.sufixo}</Link>
              </p>
            </div>
            <Demonstracao produto={p.sufixo.toLowerCase() as Cena} legenda={false} />
          </article>
        ))}
      </section>

      <section className="ini-sec is-nevoa ini-painel">
        <header className="ini-cab">
          <h2>Você acompanha tudo pelo NeuraManager</h2>
          <p>É o painel dos seus produtos. Cada um tem a sua tela, com conversas, ajustes e números. Você lê o que a IA respondeu e corrige quando quiser.</p>
          {user?.temAcessoManager && <Link className="ini-link" to="/neuramanager">Abrir o NeuraManager</Link>}
        </header>
        <figure>
          <figcaption>Conversas do NeuraBot, com uma conta de exemplo</figcaption>
          <picture>
            <source media="(max-width: 640px)" srcSet={asset(`assets/imgs/neuramanager-celular-${foto}.webp`)} width={780} height={1060} />
            <img src={asset(`assets/imgs/neuramanager-${foto}.webp`)} width={2400} height={1370} loading="lazy"
              alt="Tela do NeuraManager com a lista de conversas do NeuraBot. Uma cliente está marcada como esperando você." />
          </picture>
        </figure>
      </section>

      <section className="ini-sec">
        <header className="ini-cab"><h2>Como começar</h2></header>
        <ol className="ini-passos">
          {PASSOS.map(([titulo, texto]) => <li key={titulo}><h3>{titulo}</h3><p>{texto}</p></li>)}
        </ol>
      </section>

      <section className="ini-sec ini-precos">
        <header className="ini-cab">
          <h2>Quanto custa</h2>
          <p>Preço por mês, sem taxa de adesão. Você cancela quando quiser, sem multa.</p>
          {desconto > 0 && <p>Na primeira compra, {desconto}% de desconto.</p>}
          <div className="ini-acoes">{principal}<Button size="lg" variant="ghost" to="/planos">Comparar os planos</Button></div>
        </header>
        <table>
          <caption className="sr-only">Preços por mês</caption>
          <thead className="sr-only"><tr><th scope="col">Nome</th><th scope="col">O que inclui</th><th scope="col">Preço por mês</th></tr></thead>
          <tbody>
            <tr><th colSpan={3} scope="rowgroup">Um produto só</th></tr>
            {VITRINE.map((v) => (
              <tr key={v.slug}><th scope="row"><Link to={`/${v.slug}`}>Neura{v.sufixo}</Link></th><td>{v.titulo}</td><td>{money(preco(v.slug) ?? 0)}</td></tr>
            ))}
          </tbody>
          <tbody>
            <tr><th colSpan={3} scope="rowgroup">Os três juntos</th></tr>
            {planos?.map((p) => (
              <tr key={p.slug}><th scope="row"><Link to="/planos">{p.nome}</Link></th>
                <td>{p.descricao}{p.slug === 'essencial' && separados > p.precoMensal && <strong> Separados custariam {money(separados)}.</strong>}</td><td>{money(p.precoMensal)}</td></tr>
            ))}
          </tbody>
          <tfoot><tr><td colSpan={3}>
            <p>No pagamento anual, o Essencial e o Core saem {config.DESCONTO_ANUAL}% mais baratos.</p>
            <p>O NeuraBot dá cerca de 300 respostas por mês, avulso ou no Essencial, e cerca de 1.000 no Core. Se a cota acabar, ele para até o mês virar, sem cobrança extra.</p>
          </td></tr></tfoot>
        </table>
      </section>

      <section className="ini-sec is-nevoa">
        <header className="ini-cab"><h2>Pagamento, cancelamento e seus dados</h2></header>
        <dl className="ini-condicoes">
          {CONDICOES.map(([titulo, texto]) => <div key={titulo}><dt>{titulo}</dt><dd>{texto}</dd></div>)}
        </dl>
      </section>

      <Depoimentos />

      <section className="ini-sec ini-duo">
        <header className="ini-cab">
          <h2>Perguntas frequentes</h2>
          <p>Não achou sua resposta? <SupportLink className="ini-link">{config.SUPPORT_EMAIL ? 'Fale com a gente' : 'Pergunte na Ajuda'}</SupportLink></p>
        </header>
        <div className="faq">
          {FAQ.map(([q, r]) => (
            <details key={q}>
              <summary>{q}<Plus className="icon" aria-hidden /></summary>
              <p>{r}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="ini-sec ini-duo ini-empresa">
        <header className="ini-cab"><h2>Conheça a NeuraField</h2></header>
        <ul>
          {EMPRESA.map(([to, nome, texto]) => (
            <li key={to}><Link to={to}><span><b>{nome}</b>{texto}</span><ChevronRight className="icon" aria-hidden /></Link></li>
          ))}
        </ul>
      </section>

      <section className="ini-sec ini-fim tinta">
        <div>
          <h2>{podeTestar ? `Teste com o seu negócio por ${config.TESTE_DIAS} dias` : 'Comece pelo que mais toma o seu tempo'}</h2>
          <p>{podeTestar ? 'O teste libera os três produtos, sem cartão. Se você não assinar, nada é cobrado.'
            : 'Assine um produto ou os três juntos e cancele quando quiser.'}</p>
        </div>
        <div className="ini-acoes">{principal}<Button size="lg" variant="ghost" to="/planos">Ver planos e preços</Button></div>
      </section>
    </div>
  );
}
