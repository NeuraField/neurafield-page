/** Termos de Uso da NeuraField. Dados do responsável e versão em lib/legal.ts. */
import { Link } from 'react-router-dom';
import { INDIQUE } from '../../components/indicacao/Comissao';
import { NIVEIS } from '../../components/indicacao/Niveis';
import { Contato, PaginaLegal, Responsavel, type Secao } from '../../components/legal/PaginaLegal';
import { config } from '../../lib/config';

const SECOES: Secao[] = [
  {
    id: 'aceite', titulo: 'Quem somos e o aceite destes termos',
    corpo: <>
      <p>Estes Termos regem o uso do site e dos produtos da <Responsavel /> ("NeuraField", "NF", "nós"). Ao criar uma conta você declara
        que leu e aceita estes Termos e a <Link className="link" to="/privacidade">Política de Privacidade</Link>. A data e a versão do seu aceite
        ficam registradas na sua conta.</p>
      <p>Se você não concorda com algum ponto, não crie a conta nem use os produtos.</p>
    </>,
  },
  {
    id: 'conta', titulo: 'Sua conta',
    corpo: <>
      <p>Para criar uma conta você precisa ter 18 anos ou mais, ou estar autorizado pelo seu responsável legal, que passa a responder pelo uso.
        Quem contrata em nome de uma empresa declara ter poderes para isso.</p>
      <ul>
        <li>Use dados verdadeiros e um e-mail que seja seu. Pedimos que você confirme o e-mail por um link.</li>
        <li>Você é responsável por guardar sua senha e por tudo que for feito com a sua conta. Recomendamos ligar a verificação em duas etapas.</li>
        <li>Se perceber um acesso que não foi você, troque a senha, use "sair de todos os aparelhos" e fale com a gente.</li>
      </ul>
    </>,
  },
  {
    id: 'servicos', titulo: 'O que oferecemos',
    corpo: <>
      <p>A NeuraField oferece ferramentas de inteligência artificial e automação, como o NeuraBot (atendimento), a NeuraSheet (planilhas e dados)
        e a NeuraWave (redes sociais), gerenciadas pelo NeuraManager. O que cada plano inclui está descrito na
        página de <Link className="link" to="/planos">Planos</Link>, que faz parte destes Termos.</p>
      <p>Podemos melhorar, mudar ou retirar funções. Se uma mudança tirar algo importante de um plano que você já pagou, avisamos antes e você
        pode cancelar com reembolso proporcional do período não usado.</p>
      <p>Funções que dependem de outras empresas (por exemplo publicar no Instagram ou no TikTok) seguem também as regras dessas empresas e podem
        parar de funcionar se elas mudarem as regras ou recusarem o acesso.</p>
    </>,
  },
  {
    id: 'ia', titulo: 'Sobre a inteligência artificial',
    corpo: <>
      <p>As respostas, textos, análises e publicações geradas pela IA podem conter erros. Elas são uma ajuda, não uma garantia: confira antes de
        usar em decisões importantes ou de publicar. Você é responsável pelo que decidir publicar ou enviar aos seus clientes.</p>
      <p>Para funcionar, o conteúdo que você manda para a IA é processado por um provedor de IA contratado pela NeuraField, conforme a
        Política de Privacidade. Não usamos o seu conteúdo para treinar modelos de IA.</p>
    </>,
  },
  {
    id: 'pagamento', titulo: 'Planos, pagamento e renovação',
    corpo: <>
      <ul>
        <li>Os preços aparecem na página de Planos antes da compra. O pagamento é processado pelo Mercado Pago; a NeuraField não recebe nem guarda
          os dados do seu cartão.</li>
        <li>Assinaturas mensais e anuais renovam sozinhas no fim de cada período, até você cancelar. Você pode cancelar a qualquer momento em{' '}
          <Link className="link" to="/conta/pedidos">Pedidos e pagamentos</Link>: o plano continua até o fim do período já pago e não renova.</li>
        <li>Você também pode pagar só um período, com Pix, boleto ou cartão. Ele não renova sozinho, e avisamos por e-mail antes de acabar.</li>
        <li>Se um pagamento de renovação falhar, o acesso continua por mais 5 dias. Depois disso o plano pausa até o pagamento ser regularizado.
          Nada do que você criou é apagado por isso.</li>
        <li>Se o preço mudar, avisamos antes da próxima renovação. O preço novo só vale a partir dela.</li>
      </ul>
    </>,
  },
  {
    id: 'arrependimento', titulo: 'Direito de arrependimento e reembolso',
    corpo: <>
      <p>Como a compra é feita pela internet, você pode desistir em até <b>7 dias</b> depois da contratação (art. 49 do Código de Defesa do
        Consumidor) e recebe de volta o valor pago, pelo mesmo meio de pagamento. Para pedir, toque em <b>Desistir</b> na compra, em{' '}
        <Link className="link" to="/conta/pedidos">Pedidos e pagamentos</Link>, ou fale com a gente em <Contato />.</p>
      <p>Depois desses 7 dias, o cancelamento interrompe as próximas cobranças, mas o período já pago não é devolvido, salvo falha nossa
        que impeça o uso do serviço ou o que a lei exigir.</p>
    </>,
  },
  {
    id: 'teste', titulo: 'Teste grátis',
    corpo: <>
      <p>A NeuraField pode oferecer um teste grátis do plano Core por {config.TESTE_DIAS} dias, uma vez por conta, para quem ainda não é cliente e já
        confirmou o e-mail. O teste não pede cartão e não vira cobrança sozinho: quando acaba, a IA dos produtos pausa e nada do que você criou
        é apagado. Durante o teste a cota de uso da IA é menor que a do plano pago.</p>
      <p>Criar várias contas para repetir o teste não é permitido e pode levar ao bloqueio dessas contas.</p>
    </>,
  },
  {
    id: 'indicacao', titulo: 'Indicação e comissão',
    corpo: <>
      <p>Quem tem conta na NeuraField, confirmou o e-mail e não é da nossa equipe pode criar um link de indicação em{' '}
        <Link className="link" to="/neurapartners#indique">Indique e ganhe</Link>. Ao criar o link, você aceita estas regras:</p>
      <ul>
        <li>A comissão é uma parte do que cada cliente pagou na <b>primeira compra</b>, quando ele cria a conta em até 30 dias depois de abrir o
          seu link pela primeira vez, no mesmo navegador. Se ele abriu mais de um link, vale o primeiro.</li>
        <li>Quem indica recebe de {INDIQUE.min}% a {INDIQUE.max}%, começando em {INDIQUE.min}%. A sua porcentagem aparece junto do link e, se mudar, vale só
          para as vendas seguintes.</li>
        <li>Empresa com a parceria aprovada recebe conforme o nível: {NIVEIS.map((n) => `${n.nome}, ${n.percentual}%${n.clientes ? ` (a partir de ${n.clientes} clientes)` : ''}`).join('; ')}.
          Contam os clientes que passaram do prazo de desistência sem receber o dinheiro de volta. O nível muda sozinho, e com ele os
          limites dos produtos que a empresa usa de graça enquanto for parceira.</li>
        <li>Renovações, compras seguintes, compras pelo próprio link e clientes que já compraram antes não geram comissão.</li>
        <li>A comissão é liberada depois dos 7 dias que o cliente tem para desistir. Se o pagamento dele for devolvido ou contestado, ela é
          cancelada, e passa a contar a próxima compra dele, se houver.</li>
        <li>O pagamento é combinado com a nossa equipe pelo e-mail da sua conta. Menores de 18 anos recebem por meio do responsável legal.</li>
        <li>Divulgue com a verdade: não prometa o que os produtos não fazem, não mande spam e não se apresente como funcionário da NeuraField.
          Vendas feitas com contas falsas ou enganando clientes não geram comissão.</li>
      </ul>
      <p>Indicar é opcional e não cria vínculo de emprego nem sociedade com a NeuraField. Se as regras mudarem ou a comissão acabar, avisamos
        antes, e o que você já vendeu continua valendo.</p>
    </>,
  },
  {
    id: 'uso', titulo: 'Uso permitido',
    corpo: <>
      <p>Você concorda em não usar a NeuraField para:</p>
      <ul>
        <li>Fazer algo ilegal, enganar pessoas, aplicar golpes ou se passar por outra pessoa ou empresa.</li>
        <li>Enviar spam, mensagens em massa não solicitadas ou conteúdo de ódio, assédio, violência ou exploração.</li>
        <li>Publicar conteúdo que viole direitos autorais, marcas ou a privacidade de outras pessoas.</li>
        <li>Tratar dados pessoais de terceiros sem base legal (por exemplo, dados de clientes sem o consentimento ou outra base da LGPD).</li>
        <li>Tentar invadir, sobrecarregar, copiar ou burlar os limites e a segurança da plataforma, ou revender o acesso sem autorização.</li>
      </ul>
      <p>Os planos têm limites de uso da IA para manter o serviço estável para todos. Uso automatizado abusivo pode ser freado ou bloqueado.</p>
    </>,
  },
  {
    id: 'conteudo', titulo: 'Seu conteúdo e os dados dos seus clientes',
    corpo: <>
      <p>O conteúdo que você coloca na NeuraField (textos, planilhas, prompts, memórias da IA, publicações) continua sendo seu. Você nos dá
        apenas a permissão necessária para guardar, processar e mostrar esse conteúdo para prestar o serviço a você.</p>
      <p>Quando você usa os produtos com dados dos <b>seus</b> clientes (por exemplo, as conversas do NeuraBot), você é o controlador desses dados
        perante a LGPD e a NeuraField atua como operadora, tratando esses dados só para prestar o serviço, conforme a Política de Privacidade.
        Você pode exportar seus dados a qualquer momento em <Link className="link" to="/conta/seguranca">Privacidade e segurança</Link>.</p>
    </>,
  },
  {
    id: 'propriedade', titulo: 'Propriedade da NeuraField',
    corpo: <p>A marca NeuraField, os nomes dos produtos, o site, o código e o visual são da NeuraField. Estes Termos não transferem nenhum desses
      direitos para você, só o direito de usar os produtos enquanto a sua conta e o seu plano estiverem ativos.</p>,
  },
  {
    id: 'disponibilidade', titulo: 'Disponibilidade e responsabilidade',
    corpo: <>
      <p>Trabalhamos para manter a plataforma no ar e segura, com backups e monitoramento, mas ela pode ficar fora do ar por manutenção, falhas
        de fornecedores ou situações que não controlamos. Avisamos as manutenções planejadas quando possível.</p>
      <p>Na medida permitida pela lei, a NeuraField não responde por lucros cessantes ou prejuízos indiretos decorrentes do uso da plataforma ou
        das respostas da IA. Nada nestes Termos limita os direitos que o Código de Defesa do Consumidor garante a você.</p>
    </>,
  },
  {
    id: 'encerramento', titulo: 'Suspensão e encerramento',
    corpo: <>
      <p>Você pode parar de usar e excluir a sua conta quando quiser, no fim da página{' '}
        <Link className="link" to="/conta/perfil">Minha conta</Link>, ou falando com a gente em <Contato />.</p>
      <p>Podemos suspender ou encerrar uma conta que viole estes Termos, depois de avisar e dar chance de explicação, exceto em casos graves
        (fraude, risco à segurança ou a outras pessoas, ordem judicial). Planos pagos encerrados sem culpa sua têm reembolso proporcional.</p>
    </>,
  },
  {
    id: 'mudancas', titulo: 'Mudanças nestes Termos',
    corpo: <p>Podemos atualizar estes Termos. Mudanças importantes são avisadas por e-mail ou no site com pelo menos 15 dias de antecedência.
      Se você não concordar, pode cancelar antes de a mudança valer. A data da versão fica no topo desta página.</p>,
  },
  {
    id: 'lei', titulo: 'Lei aplicável e contato',
    corpo: <>
      <p>Estes Termos seguem as leis do Brasil. Se você for consumidor, pode resolver qualquer questão no foro do seu domicílio.</p>
      <p>Dúvidas, pedidos ou reclamações: <Contato />. Antes de qualquer disputa, fale com a gente: a maioria dos problemas se resolve rápido.</p>
    </>,
  },
];

export default function Termos() {
  return (
    <PaginaLegal titulo="Termos de Uso" secoes={SECOES} outra={{ to: '/privacidade', nome: 'Política de Privacidade' }}
      resumo={<>
        <h2>Em resumo</h2>
        <ul>
          <li>Seus dados e seu conteúdo continuam seus. Não usamos o seu conteúdo para treinar IA.</li>
          <li>Assinaturas renovam sozinhas e podem ser canceladas a qualquer momento; em até 7 dias da compra você pode desistir e receber de volta.</li>
          <li>A IA ajuda, mas pode errar: confira antes de publicar ou decidir.</li>
          <li>Não vale usar a NF para golpes, spam ou para burlar os limites.</li>
        </ul>
        <p className="card-text">O resumo ajuda a ler, mas o que vale é o texto completo abaixo.</p>
      </>} />
  );
}
