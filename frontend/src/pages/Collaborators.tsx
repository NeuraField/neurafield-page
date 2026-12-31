/**
 * NeuraCollaborators: como ajudar a NF estando de fora (indicar com comissão, divulgar, reportar erros e sugerir).
 * Quem é da equipe não é "colaborador", e a troca com benefícios é a parceria (NeuraPartners).
 */
import { MinhasIndicacoes, RegrasComissao, COMISSAO_MAXIMA } from '../components/indicacao/Comissao';
import { Button } from '../components/ui/Button';
import { abrirAjuda } from '../components/ui/SupportLink';
import { useAuth } from '../context/AuthContext';

const FORMAS: { titulo: string; texto: string; acao: string; fazer: () => void }[] = [
  { titulo: 'Reportar erros', texto: 'Algo quebrou ou ficou confuso? Conte o que aconteceu e em qual página.',
    acao: 'Reportar um erro', fazer: () => abrirAjuda('erro') },
  { titulo: 'Dar sugestões', texto: 'Sentiu falta de alguma coisa nos produtos ou no site? A ideia vai direto para a equipe.',
    acao: 'Mandar uma sugestão', fazer: () => abrirAjuda('sugestao') },
];

const DIFERENCA: [string, string, string][] = [
  ['Quem pode ser', 'Qualquer pessoa', 'Empresas, do MEI à grande empresa'],
  ['Comissão pela primeira compra de cada cliente', `De 10% a ${COMISSAO_MAXIMA.colaborador}%`, `De 10% a ${COMISSAO_MAXIMA.parceiro}%`],
  ['Reporta erros e dá sugestões', 'Sim', 'Sim'],
  ['Recebe outros benefícios da NF', 'Não', 'Sim, conforme o combinado'],
  ['Como começar', 'Criar a conta e pegar o link nesta página', 'Pelo formulário do NeuraPartners'],
];

export default function Collaborators() {
  const { user } = useAuth();
  const parceiro = user?.equipe?.cargo === 'parceiro';
  return (
    <div className="content hub pag">
      <header className="pag-topo">
        <div className="sec-head">
          <h1 className="pag-titulo">Ajude a NeuraField a crescer</h1>
          <p className="sec-lead">Colaborador é quem está de fora da equipe e ajuda do seu jeito: indica clientes e recebe comissão, divulga, reporta erros
            e manda ideias. Não é vaga de emprego.</p>
        </div>
      </header>

      <section className="hub-sec">
        <div className="sec-head">
          <h2>Seu link de indicação</h2>
          <p className="sec-lead">Mande para quem tem um negócio. Cada cliente que vier por ele rende comissão para você.</p>
        </div>
        <MinhasIndicacoes pagina="/neuracollaborators" />
      </section>

      <RegrasComissao maximo={COMISSAO_MAXIMA[parceiro ? 'parceiro' : 'colaborador']} />

      <section className="hub-sec">
        <div className="sec-head"><h2>Outras formas de ajudar</h2></div>
        <ul className="formas">
          {FORMAS.map((f) => (
            <li key={f.titulo} className="forma">
              <div><h3>{f.titulo}</h3><p>{f.texto}</p></div>
              <Button variant="ghost" onClick={f.fazer}>{f.acao}</Button>
            </li>
          ))}
        </ul>
      </section>

      <section className="hub-sec">
        <div className="sec-head">
          <h2>Colaborador ou parceiro?</h2>
          <p className="sec-lead">O parceiro faz tudo o que o colaborador faz, com comissão maior, e ainda recebe outros benefícios da NF.</p>
        </div>
        <div className="table-wrap"><table className="table table-planos">
          <thead><tr><th scope="col"><span className="sr-only">O que muda</span></th><th scope="col">Colaborador</th><th scope="col">Parceiro</th></tr></thead>
          <tbody>{DIFERENCA.map(([o, c, p]) => (
            <tr key={o}><th scope="row">{o}</th><td data-plano="Colaborador">{c}</td><td data-plano="Parceiro">{p}</td></tr>
          ))}</tbody>
        </table></div>
        <div className="hero-actions"><Button variant="ghost" to="/neurapartners">Conhecer a parceria</Button></div>
      </section>
    </div>
  );
}
