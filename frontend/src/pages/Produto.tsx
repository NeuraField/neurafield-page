/** Página de cada produto (/neurabot, /neurasheet, /neurawave): o link para mandar a quem se interessou por um só. */
import { useEffect, useState } from 'react';
import { ArrowRight, Check, Plus, TriangleAlert } from 'lucide-react';
import { Demonstracao } from '../components/home/Demonstracao';
import { Preco } from '../components/loja/Preco';
import { BotaoTeste, usePodeTestar } from '../components/loja/TesteGratis';
import { Button } from '../components/ui/Button';
import { Reveal, Stagger, StaggerItem } from '../components/ui/Reveal';
import { SupportLink } from '../components/ui/SupportLink';
import { useAuth } from '../context/AuthContext';
import { usePlans, useProducts } from '../hooks/useCatalog';
import { useCheckout } from '../hooks/useCheckout';
import { aplicarDesconto, useDesconto } from '../hooks/useDesconto';
import { config } from '../lib/config';
import { money } from '../lib/format';
import type { ProdutoNeura } from '../lib/neuraflow';
import { VITRINE } from '../lib/vitrine';

interface Texto {
  titulo: [string, string];
  lead: string;
  faz: [string, string][];
  comeco: [string, string][];
  faq: [string, string][];
}

/** Só o que o sistema faz hoje. O que depende das redes sociais aparece no aviso (lib/vitrine.ts). */
const TEXTOS: Record<ProdutoNeura, Texto> = {
  neurabot: {
    titulo: ['Seu cliente pergunta.', 'O NeuraBot responde.'],
    lead: 'De madrugada, no domingo ou quando a loja está cheia. Ele usa só o que você ensinou sobre o seu negócio e chama você quando alguém pede uma pessoa.',
    faz: [
      ['Responde com as suas informações', 'Horários, preços, entrega, trocas. Você escreve do seu jeito e muda quando quiser.'],
      ['Atende no seu site', 'Uma linha de código coloca o chat no canto da página, com a cor da sua marca.'],
      ['Atende no Telegram', 'Você cria o robô no Telegram, cola o código dele no painel e ele começa a responder.'],
      ['Sabe a hora de parar', 'Quando o cliente pede uma pessoa, a conversa fica marcada e você recebe um aviso.'],
      ['Guarda tudo', 'Cada conversa fica salva para você ler, conferir e melhorar as respostas.'],
      ['Não inventa preço', 'Se a resposta não está no que você escreveu, ele diz que não sabe e passa o seu contato.'],
    ],
    comeco: [
      ['Conte sobre o negócio', 'Preencha o que ele precisa saber. Dá para copiar do cardápio ou das respostas que você já manda.'],
      ['Teste antes de ligar', 'Converse com ele no painel, como se fosse um cliente, e ajuste o que não gostou.'],
      ['Ligue onde quiser', 'Conecte o Telegram ou cole a linha no seu site.'],
    ],
    faq: [
      ['Ele pode errar?', 'Pode, como toda IA. Por isso ele se limita ao que você escreveu e todas as conversas ficam salvas para você conferir.'],
      ['Preciso ter um site?', 'Não. Você pode usar só no Telegram e colocar o chat no site depois, se quiser.'],
      ['Quantas respostas eu tenho por mês?', 'Cada plano tem uma cota de IA, mostrada na página de planos e no painel. Quando ela acaba, ele para até o mês virar: você nunca paga a mais por susto.'],
    ],
  },
  neurasheet: {
    titulo: ['Sua planilha bagunçada,', 'arrumada em minutos.'],
    lead: 'Envie o arquivo do Excel ou CSV. A NeuraSheet mostra o que está errado, arruma o que você aprovar e monta um relatório para baixar.',
    faz: [
      ['Aponta os erros', 'Células vazias, linhas repetidas e datas escritas de jeitos diferentes, com o lugar de cada um.'],
      ['Arruma por você', 'Peça em português: "deixa as datas no mesmo formato" ou "coloca os nomes em maiúsculo".'],
      ['Responde perguntas', '"Qual produto vendeu mais?" As contas são feitas em cima das suas linhas.'],
      ['Monta o relatório', 'Um arquivo do Excel com o resumo, pronto para mandar ao contador ou ao sócio.'],
      ['Guarda as versões', 'Não gostou de uma mudança? Volte para a versão de antes com um clique.'],
      ['Recebe dados sozinha', 'Seu sistema pode mandar as vendas para uma planilha por um endereço próprio.'],
    ],
    comeco: [
      ['Envie a planilha', 'Arquivo .xlsx ou .csv, do jeito que ela está hoje.'],
      ['Veja o que precisa de atenção', 'A lista de problemas aparece junto com um resumo do conteúdo.'],
      ['Baixe o resultado', 'A planilha arrumada e o relatório ficam prontos para usar.'],
    ],
    faq: [
      ['Vou perder a minha planilha original?', 'Não. O arquivo do seu computador não muda, e aqui cada alteração guarda a versão de antes.'],
      ['Meus dados ficam seguros?', 'Só a sua conta vê as suas planilhas. Você pode baixar ou apagar tudo quando quiser.'],
      ['Preciso saber fórmulas?', 'Não. Você pede em português e confere o resultado na tela.'],
    ],
  },
  neurawave: {
    titulo: ['Seus posts prontos', 'para revisar.'],
    lead: 'Conte sobre a sua marca e a NeuraWave cria imagens e carrosséis com legenda e hashtags. Nada vai ao ar sem você ver e aprovar antes.',
    faz: [
      ['Escreve no seu tom', 'Você conta como a sua marca fala e ela segue esse jeito em cada legenda.'],
      ['Cria imagem ou carrossel', 'Você escolhe o formato. As artes saem com a cor da sua marca, prontas para baixar. Vídeo chega em breve.'],
      ['Mostra antes de publicar', 'Veja cada arte com a legenda e troque o que quiser antes de decidir.'],
      ['Organiza a agenda', 'Posts de uma imagem ficam numa fila com dia e hora. Você muda, cancela ou aprova.'],
      ['Usa as suas fotos', 'Ponha uma foto sua no fundo das artes, direto do celular ou do computador.'],
      ['Aprende com o resultado', 'No plano Core, lê o desempenho dos posts e ajusta os próximos.'],
    ],
    comeco: [
      ['Conte sobre a marca', 'O que você vende, para quem e como gosta de falar.'],
      ['Peça os posts', 'Escolha imagem ou carrossel, quantos e sobre o quê.'],
      ['Revise e publique', 'Ajuste o que quiser, baixe as artes e publique.'],
    ],
    faq: [
      ['Ela publica sem eu ver?', 'Não. Todo post passa por você antes de entrar na agenda.'],
      ['Ela cria a imagem?', 'Sim. Ela monta artes com texto e a cor da sua marca, numa imagem só ou em carrossel, e você pode pôr uma foto sua no fundo. Ela ainda não cria fotos nem vídeos do zero.'],
      ['Já publica sozinha nas redes?', 'A publicação automática depende da liberação do Instagram e do TikTok, que está em análise. Até lá, você baixa as artes, copia a legenda e publica pelo aplicativo.'],
    ],
  },
};

export default function Produto({ slug }: { slug: ProdutoNeura }) {
  const { user, isDemo } = useAuth();
  const { data: produtos, offline } = useProducts();
  const { data: planos } = usePlans();
  const { comprar, loadingKey } = useCheckout();
  const desconto = useDesconto();
  const podeTestar = usePodeTestar();
  const [copiado, setCopiado] = useState(false);
  useEffect(() => setCopiado(false), [slug]);

  const t = TEXTOS[slug];
  const v = VITRINE.find((x) => x.slug === slug)!;
  const preco = produtos?.find((p) => p.slug === slug)?.preco;
  const essencial = planos?.find((p) => p.slug === 'essencial');
  const tem = Boolean(user && !isDemo && user.produtos.includes(slug));
  const nome = <>Neura<span className="marca-fim">{v.sufixo}</span></>;

  const assinar = tem
    ? <Button size="lg" to={`/neuramanager/${slug}`}>Abrir o Neura{v.sufixo} <ArrowRight className="icon" /></Button>
    : <Button size="lg" variant={podeTestar ? 'ghost' : 'primary'} disabled={offline || !preco} loading={loadingKey === slug}
        onClick={() => comprar([{ tipo: 'produto', slug }], slug)}>Assinar{preco ? ` por ${money(preco)}/mês` : ''}</Button>;

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="produto-marca"><v.icon className="icon" aria-hidden /><span>{nome}</span></p>
          <h1>{t.titulo[0]} {t.titulo[1]}</h1>
          <p className="lead">{t.lead}</p>
          {v.aviso && <p className="prod-aviso">{v.aviso}</p>}
          <div className="hero-actions">{podeTestar && !tem && <BotaoTeste size="lg" />}{assinar}</div>
          {offline && !tem && <div className="notice notice-warn"><TriangleAlert className="icon" aria-hidden />
            <p>Servidor indisponível no momento: os preços são uma prévia e a compra fica liberada quando ele voltar.</p></div>}
          {podeTestar && !tem && <p className="produto-nota">O teste libera os três produtos por {config.TESTE_DIAS} dias, sem cartão.</p>}
        </div>
        <Demonstracao so={v.sufixo.toLowerCase() as 'bot' | 'sheet' | 'wave'} />
      </section>

      <div className="content hub">
        <section className="hub-sec">
          <Reveal className="sec-head"><h2>O que faz por você.</h2></Reveal>
          <Stagger className="seg-grid">
            {t.faz.map(([titulo, texto]) => (
              <StaggerItem key={titulo} className="seg-item"><Check className="icon" aria-hidden /><h3>{titulo}</h3><p>{texto}</p></StaggerItem>
            ))}
          </Stagger>
        </section>

        <section className="hub-sec">
          <Reveal className="sec-head"><h2>Como você começa.</h2></Reveal>
          <Stagger className="passos">
            {t.comeco.map(([titulo, texto], i) => (
              <StaggerItem key={titulo} className="passo"><span className="passo-n">{i + 1}</span><h3>{titulo}</h3><p>{texto}</p></StaggerItem>
            ))}
          </Stagger>
        </section>

        {/* ─── Preço: sozinho ou no pacote (contas feitas com o catálogo) ─── */}
        <section className="hub-sec produto-precos">
          <Reveal className="prod-card">
            <h3 className="prod-nome">{nome}</h3>
            <p className="prod-texto">Só este produto. Cancele quando quiser, sem multa.</p>
            <div className="prod-pe">
              {preco ? <Preco preco={preco} final={desconto > 0 && !tem ? aplicarDesconto(preco, desconto) : null} sufixo="/mês" /> : <span />}
              {tem ? <Button size="sm" variant="ghost" to={`/neuramanager/${slug}`}>Abrir</Button>
                : <Button size="sm" variant="outline" disabled={offline || !preco} onClick={() => comprar([{ tipo: 'produto', slug }], slug)}>Assinar</Button>}
            </div>
          </Reveal>
          {essencial && preco && (
            <Reveal className="prod-card is-destaque plano-card">
              <h3 className="prod-nome">Pacote {essencial.nome}</h3>
              <p className="prod-texto">
                {essencial.precoMensal > preco
                  ? <>Por mais {money(essencial.precoMensal - preco)} por mês, leve também {VITRINE.filter((x) => x.slug !== slug).map((x) => `Neura${x.sufixo}`).join(' e ')}.</>
                  : 'Os três produtos juntos.'}
              </p>
              <div className="prod-pe">
                <Preco preco={essencial.precoMensal} final={desconto > 0 ? aplicarDesconto(essencial.precoMensal, desconto) : null} sufixo="/mês" />
                <Button size="sm" to="/planos">Comparar</Button>
              </div>
            </Reveal>
          )}
        </section>

        <section className="hub-sec faq-sec">
          <Reveal className="sec-head"><h2>Perguntas comuns</h2>
            <p className="sec-lead">Outra dúvida? <SupportLink className="link">Fale com a gente</SupportLink></p></Reveal>
          <Reveal className="faq">
            {t.faq.map(([q, r]) => <details key={q}><summary>{q}<Plus className="icon" aria-hidden /></summary><p>{r}</p></details>)}
          </Reveal>
        </section>

        <Reveal>
          <section className="cta-final">
            <h2>Veja funcionando com o seu negócio.</h2>
            <p>{podeTestar && !tem ? `${config.TESTE_DIAS} dias do Core com os três produtos, sem cartão.` : 'Você cancela quando quiser, sem multa.'}</p>
            <div className="hero-actions">
              {podeTestar && !tem ? <BotaoTeste size="lg" /> : assinar}
              <Button size="lg" variant="ghost" to="/planos">Ver planos e preços</Button>
            </div>
            <Button variant="text" size="sm" onClick={() => {
              navigator.clipboard?.writeText(`https://neurafield.com.br/${slug}`).then(() => setCopiado(true)).catch(() => {});
            }}>{copiado ? 'Link copiado' : 'Copiar o link desta página'}</Button>
          </section>
        </Reveal>
      </div>
    </>
  );
}
