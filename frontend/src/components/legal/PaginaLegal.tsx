/** Layout dos textos legais (Termos de Uso e Política de Privacidade): título, versão, sumário e seções. */
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Reveal } from '../ui/Reveal';
import { SupportLink } from '../ui/SupportLink';
import { LEGAL, versaoBR } from '../../lib/legal';

export type Secao = { id: string; titulo: string; corpo: ReactNode };

/** "NeuraField" e, se preenchidos em lib/legal.ts, o nome e o documento do responsável. */
export function Responsavel() {
  const { nome, documento } = LEGAL.RESPONSAVEL;
  return <>NeuraField{nome && <>, mantida por {nome}</>}{documento && <> ({documento})</>}</>;
}

/** Como falar com a NF sobre o texto: e-mail (se houver) ou o formulário de contato. */
export function Contato() {
  return LEGAL.email
    ? <a className="link" href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
    : <SupportLink className="link">nosso formulário de contato</SupportLink>;
}

export function PaginaLegal({ titulo, resumo, secoes, outra }: {
  titulo: string; resumo: ReactNode; secoes: Secao[]; outra: { to: string; nome: string };
}) {
  return (
    <div className="content narrow legal">
      <Reveal>
        <h1 className="h1-settings">{titulo}</h1>
        <p className="card-text" style={{ fontSize: 14, marginTop: 6 }}>Versão de {versaoBR()}. Veja também: <Link className="link" to={outra.to}>{outra.nome}</Link>.</p>
      </Reveal>
      <Reveal className="panel legal-resumo">{resumo}</Reveal>
      <nav className="panel legal-sumario" aria-label="Sumário">
        <h2>Sumário</h2>
        <ol>{secoes.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.titulo}</a></li>)}</ol>
      </nav>
      <article className="legal-texto">
        {secoes.map((s, i) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-t`}>
            <h2 id={`${s.id}-t`}>{i + 1}. {s.titulo}</h2>
            {s.corpo}
          </section>
        ))}
      </article>
    </div>
  );
}
