/**
 * Política de Privacidade da NeuraField (LGPD). Dados do responsável e versão em lib/legal.ts.
 * A lista de dados e de fornecedores segue o que o sistema faz de verdade: se trocar um fornecedor
 * ou começar a guardar um dado novo, atualize aqui.
 */
import { Link } from 'react-router-dom';
import { Contato, PaginaLegal, Responsavel, type Secao } from '../../components/legal/PaginaLegal';

const DADOS: [string, string, string][] = [
  ['Cadastro', 'Nome, e-mail, senha (guardada só como hash, nunca em texto), foto opcional e a data em que você aceitou estes textos.',
    'Executar o contrato (criar e manter sua conta).'],
  ['Segurança', 'Registro de acessos e ações da conta (data, IP e tipo de aparelho), verificação em duas etapas, chaves de acesso (passkeys) e códigos de recuperação (guardados como hash).',
    'Obrigação legal (Marco Civil da Internet) e legítimo interesse em proteger sua conta.'],
  ['Pagamentos', 'Pedidos, planos, valores, status e o identificador do pagamento no Mercado Pago. Os dados do cartão ficam só no Mercado Pago.',
    'Executar o contrato e cumprir obrigações fiscais.'],
  ['Uso dos produtos', 'O que você cria no NeuraManager: prompts, configurações, planilhas, conversas do NeuraBot, publicações da NeuraWave, memórias da IA e o volume de uso da IA (para os limites do plano).',
    'Executar o contrato (prestar o serviço que você contratou).'],
  ['Contas conectadas', 'Quando você conecta Instagram, TikTok ou outra conta, guardamos a autorização (token) que essa plataforma nos dá, de forma cifrada. Nunca pedimos nem guardamos a senha dessas contas.',
    'Executar o contrato, a seu pedido.'],
  ['Suporte', 'As mensagens que você manda no chat de ajuda e o e-mail, se você informar.', 'Executar o contrato e legítimo interesse em responder você.'],
  ['Indicação', 'Se você chegou por um link de indicação, o código ou o nome de quem indicou. Fica no seu navegador por 30 dias e vai para a sua conta quando você se cadastra. Quem indicou vê quantas contas foram criadas pelo link e, da primeira compra de cada uma, o que foi comprado, o valor, a data e se ela está em conferência ou foi cancelada, sem o seu nome nem o seu e-mail.',
    'Legítimo interesse em reconhecer e pagar quem indicou.'],
  ['Comissão', 'Se você cria um link de indicação: o código do link, a sua porcentagem, as vendas que vieram por ele e o que já foi pago a você.',
    'Executar o contrato (as regras da comissão, nos Termos de Uso) e cumprir obrigações fiscais.'],
  ['Pedido de parceria', 'Nome, empresa, porte, e-mail e telefone de contato, redes da empresa e as respostas do formulário do NeuraPartners.',
    'Procedimentos preliminares a um contrato, a seu pedido (avaliar e responder a parceria).'],
  ['Depoimento', 'O nome que você escolher mostrar, empresa ou atividade (opcional), a nota e o texto. Só aparece no site depois de aprovado, e você pode apagar quando quiser.',
    'Consentimento (você escreve e envia o depoimento).'],
  ['Preferências no aparelho', 'Sessão, tema, acessibilidade e se você já viu o tour ficam guardados no próprio navegador (armazenamento local).',
    'Necessário para o site funcionar como você escolheu.'],
];

const FORNECEDORES: [string, string, string][] = [
  ['Neon', 'Banco de dados onde ficam as informações da conta e dos produtos.', 'Estados Unidos'],
  ['Render', 'Servidores que rodam a API e a IA da NeuraField.', 'Estados Unidos'],
  ['Cloudflare', 'Entrega das páginas do site e do chat, e encaminhamento dos e-mails do nosso endereço.', 'Servidores em vários países'],
  ['Groq', 'Processa os textos enviados à IA para gerar as respostas. Não usa os dados para treinar modelos.', 'Estados Unidos'],
  ['Resend', 'Envio dos e-mails da conta (confirmação, recuperação de senha, avisos).', 'Estados Unidos'],
  ['Mercado Pago', 'Processamento dos pagamentos e assinaturas.', 'Brasil'],
  ['Meta e TikTok', 'Só se você conectar suas contas na NeuraWave: publicação e leitura de métricas, nas regras delas.', 'Estados Unidos e outros'],
];

const SECOES: Secao[] = [
  {
    id: 'quem', titulo: 'Quem cuida dos seus dados',
    corpo: <>
      <p>A <Responsavel /> é a controladora dos dados pessoais da sua conta, nos termos da Lei Geral de Proteção de Dados (Lei 13.709/2018, LGPD).
        Para qualquer assunto de privacidade, fale com a gente em <Contato />.</p>
      <p>Quando você usa nossos produtos com dados dos <b>seus</b> clientes (por exemplo, quem conversa com o seu NeuraBot), você é o controlador
        desses dados e a NeuraField é operadora: tratamos esses dados só para prestar o serviço a você, seguindo as suas instruções.</p>
    </>,
  },
  {
    id: 'dados', titulo: 'Quais dados usamos e por quê',
    corpo: <div className="tabela-wrap">
      <table className="legal-tabela">
        <thead><tr><th scope="col">O quê</th><th scope="col">Dados</th><th scope="col">Para quê (base legal)</th></tr></thead>
        <tbody>{DADOS.map(([o, d, b]) => <tr key={o}><th scope="row">{o}</th><td>{d}</td><td>{b}</td></tr>)}</tbody>
      </table>
    </div>,
  },
  {
    id: 'nao-fazemos', titulo: 'O que não fazemos',
    corpo: <ul>
      <li>Não vendemos nem alugamos seus dados.</li>
      <li>Não usamos cookies de publicidade nem ferramentas de rastreamento de terceiros.</li>
      <li>Não usamos o seu conteúdo nem o dos seus clientes para treinar modelos de IA.</li>
      <li>Não pedimos a senha das suas redes sociais: a conexão é feita pela própria plataforma (Instagram, TikTok).</li>
    </ul>,
  },
  {
    id: 'fornecedores', titulo: 'Com quem compartilhamos',
    corpo: <>
      <p>Usamos estes fornecedores para fazer a plataforma funcionar. Eles só recebem o necessário para a função de cada um:</p>
      <div className="tabela-wrap">
        <table className="legal-tabela">
          <thead><tr><th scope="col">Fornecedor</th><th scope="col">Função</th><th scope="col">Onde</th></tr></thead>
          <tbody>{FORNECEDORES.map(([n, f, o]) => <tr key={n}><th scope="row">{n}</th><td>{f}</td><td>{o}</td></tr>)}</tbody>
        </table>
      </div>
      <p>Também podemos compartilhar dados quando a lei ou uma ordem judicial exigir, ou para nos defender em processos.</p>
    </>,
  },
  {
    id: 'internacional', titulo: 'Transferência para outros países',
    corpo: <p>Parte dos fornecedores fica nos Estados Unidos, então seus dados podem ser guardados e processados lá. Fazemos isso para cumprir o
      contrato com você (art. 33 da LGPD) e escolhemos fornecedores que se comprometem por contrato a proteger os dados com segurança.</p>,
  },
  {
    id: 'tempo', titulo: 'Por quanto tempo guardamos',
    corpo: <ul>
      <li><b>Conta e conteúdo:</b> enquanto a conta existir. Quando você pede a exclusão, apagamos em até 30 dias, menos o que a lei manda guardar.</li>
      <li><b>Teste grátis e desconto da primeira compra:</b> valem uma vez por pessoa. Se você já usou e exclui a conta, guardamos por até 2 anos um
        código feito a partir do seu e-mail, sem o e-mail. Ele serve só para essa conferência.</li>
      <li><b>Backups automáticos:</b> 7 dias no plano Essencial e 30 dias no Core; depois são substituídos.</li>
      <li><b>Registros de acesso:</b> pelo menos 6 meses, como exige o Marco Civil da Internet.</li>
      <li><b>Pedidos, pagamentos e comissões:</b> pelo prazo das obrigações fiscais (em geral 5 anos). Se você excluir a conta com comissão para
        receber, guardamos o seu nome e o seu e-mail só para acertar esse pagamento e apagamos até 31 dias depois dele.</li>
      <li><b>Links de e-mail:</b> confirmação de e-mail vale 24 horas e recuperação de senha 1 hora.</li>
    </ul>,
  },
  {
    id: 'seguranca', titulo: 'Como protegemos',
    corpo: <p>Conexão sempre criptografada (HTTPS), senhas guardadas só como hash, autorizações de contas conectadas cifradas, verificação em duas
      etapas e chaves de acesso opcionais, limites contra tentativas repetidas de login, registro dos acessos e backups. Nenhum sistema é 100%
      seguro: se acontecer um incidente que possa trazer risco a você, avisamos você e a Autoridade Nacional de Proteção de Dados (ANPD).</p>,
  },
  {
    id: 'direitos', titulo: 'Seus direitos',
    corpo: <>
      <p>A LGPD (art. 18) garante a você, entre outros, o direito de:</p>
      <ul>
        <li>Saber se tratamos seus dados e ter acesso a eles. Você mesmo pode baixar uma cópia em <Link className="link" to="/conta/seguranca">Privacidade e segurança</Link>.</li>
        <li>Corrigir dados incompletos ou errados (muitos dá para corrigir no <Link className="link" to="/conta/perfil">Perfil</Link>).</li>
        <li>Pedir a exclusão dos dados, a portabilidade e informações sobre com quem compartilhamos.</li>
        <li>Revogar um consentimento e se opor a um tratamento.</li>
      </ul>
      <p>Para pedir, fale com a gente em <Contato /> usando o e-mail da sua conta. Respondemos em até 15 dias. Você também pode reclamar
        na ANPD (gov.br/anpd).</p>
    </>,
  },
  {
    id: 'menores', titulo: 'Crianças e adolescentes',
    corpo: <p>A NeuraField é feita para negócios e profissionais e não é direcionada a crianças. Menores de 18 anos só podem usar com autorização
      e acompanhamento do responsável legal. Se soubermos de uma conta de criança sem essa autorização, ela será removida.</p>,
  },
  {
    id: 'mudancas', titulo: 'Mudanças nesta política',
    corpo: <p>Quando mudarmos esta política de forma importante, avisamos por e-mail ou no site antes de a mudança valer. A data da versão fica no
      topo desta página.</p>,
  },
];

export default function Privacidade() {
  return (
    <PaginaLegal titulo="Política de Privacidade" secoes={SECOES} outra={{ to: '/termos', nome: 'Termos de Uso' }}
      resumo={<>
        <h2>Em resumo</h2>
        <ul>
          <li>Usamos seus dados para fazer a sua conta e os produtos funcionarem, e para cumprir a lei. Não vendemos dados.</li>
          <li>Sem cookies de publicidade e sem rastreadores de terceiros.</li>
          <li>Parte dos fornecedores (banco, servidores, IA, e-mail) fica nos Estados Unidos.</li>
          <li>Você pode baixar seus dados quando quiser e pedir correção ou exclusão.</li>
        </ul>
        <p className="card-text">O resumo ajuda a ler, mas o que vale é o texto completo abaixo.</p>
      </>} />
  );
}
