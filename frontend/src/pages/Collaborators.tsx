/**
 * NeuraCollaborators: como ajudar a NF estando de fora (divulgar, indicar, reportar erros e sugerir).
 * Quem é da equipe não é "colaborador", e a troca com benefícios é a parceria (NeuraPartners).
 */
import { useState } from 'react';
import { Copy } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { abrirAjuda } from '../components/ui/SupportLink';
import { useToast } from '../context/ToastContext';

const irPara = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

const FORMAS: { titulo: string; texto: string; acao: string; fazer: () => void }[] = [
  { titulo: 'Divulgar e indicar', texto: 'Fale da NeuraField nas suas redes ou para quem tem um negócio, e mande o seu link de indicação.',
    acao: 'Criar meu link', fazer: () => irPara('link') },
  { titulo: 'Reportar erros', texto: 'Algo quebrou ou ficou confuso? Conte o que aconteceu e em qual página.',
    acao: 'Reportar um erro', fazer: () => abrirAjuda('erro') },
  { titulo: 'Dar sugestões', texto: 'Sentiu falta de alguma coisa nos produtos ou no site? A ideia vai direto para a equipe.',
    acao: 'Mandar uma sugestão', fazer: () => abrirAjuda('sugestao') },
];

const DIFERENCA: [string, string, string][] = [
  ['Quem pode ser', 'Qualquer pessoa', 'Empresas, do MEI à grande empresa'],
  ['Divulga, recomenda e indica', 'Sim', 'Sim'],
  ['Reporta erros e dá sugestões', 'Sim', 'Sim'],
  ['Recebe benefícios da NF', 'Não', 'Sim, conforme o combinado'],
  ['Como começar', 'É só começar, sem cadastro', 'Pelo formulário do NeuraPartners'],
];

/** Monta o endereço que o site já entende (lib/origem.ts): o nome aparece no Painel da NF, em Clientes. */
function LinkDeIndicacao() {
  const toast = useToast();
  const [nome, setNome] = useState('');
  const codigo = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 30).replace(/-+$/, '');
  const link = codigo.length >= 2 ? `https://neurafield.com.br/?de=${codigo}` : '';
  const copiar = () => navigator.clipboard.writeText(link)
    .then(() => toast('Link copiado.', 'success'), () => toast('Não deu para copiar. Selecione o link e copie.', 'error'));

  return (
    <form className="indicacao" onSubmit={(e) => { e.preventDefault(); if (link) void copiar(); }}>
      <div className="field"><label htmlFor="ind-nome">Seu nome ou apelido</label>
        <input id="ind-nome" className="input" maxLength={40} autoComplete="nickname" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Ana da padaria" /></div>
      <div className="field"><label htmlFor="ind-link">Seu link</label>
        <input id="ind-link" className="input" readOnly value={link} placeholder="Escreva seu nome para criar o link" onFocus={(e) => e.target.select()} /></div>
      <Button type="submit" disabled={!link}><Copy className="icon icon-sm" />Copiar link</Button>
    </form>
  );
}

export default function Collaborators() {
  return (
    <div className="content hub pag">
      <header className="pag-topo">
        <div className="sec-head">
          <h1 className="pag-titulo">Ajude a NeuraField a crescer</h1>
          <p className="sec-lead">Colaborador é quem está de fora da equipe e ajuda do seu jeito: divulga, recomenda, indica, reporta erros e manda
            ideias. Não é vaga de emprego e não tem cadastro.</p>
        </div>
      </header>

      <section className="hub-sec">
        <div className="sec-head"><h2>Como você pode ajudar</h2></div>
        <ul className="formas">
          {FORMAS.map((f) => (
            <li key={f.titulo} className="forma">
              <div><h3>{f.titulo}</h3><p>{f.texto}</p></div>
              <Button variant="ghost" onClick={f.fazer}>{f.acao}</Button>
            </li>
          ))}
        </ul>
      </section>

      <section className="hub-sec" id="link" style={{ scrollMarginTop: 'calc(var(--topbar-h) + 24px)' }}>
        <div className="sec-head">
          <h2>Seu link de indicação</h2>
          <p className="sec-lead">Quando alguém cria a conta em até 30 dias depois de abrir o seu link, a equipe vê que a indicação foi sua.</p>
        </div>
        <LinkDeIndicacao />
      </section>

      <section className="hub-sec">
        <div className="sec-head">
          <h2>Colaborador ou parceiro?</h2>
          <p className="sec-lead">O parceiro faz tudo o que o colaborador faz e ainda recebe benefícios da NF.</p>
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
