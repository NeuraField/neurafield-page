/** Os três níveis de parceiro: a vitrine do NeuraPartners e o progresso de quem já é. A API decide o nível (backend/src/config/cargos.js). */
import { Check } from 'lucide-react';

export const NIVEIS = [
  { nome: 'Parceiro', clientes: 0, percentual: 20, como: 'Para começar: a equipe aprova o pedido da sua empresa.',
    ganha: ['NeuraBot, NeuraSheet e NeuraWave de graça, com os limites do Essencial', 'Sua empresa nesta página, com logo, frase e link, se você autorizar',
      'Contato direto com a equipe que faz os produtos'] },
  { nome: 'Pleno', clientes: 3, percentual: 35, como: 'Quando sua empresa trouxer 3 clientes.',
    ganha: ['Tudo do nível Parceiro', 'Os três produtos passam para os limites do Core', 'Nome do nível na vitrine, acima dos Parceiros'] },
  { nome: 'Sênior', clientes: 10, percentual: 50, como: 'Quando sua empresa trouxer 10 clientes.',
    ganha: ['Tudo do nível Pleno', 'A maior comissão da NF', 'Primeiro lugar na vitrine de parceiros'] },
] as const;

/** "Parceiro", "Parceiro Pleno" ou "Parceiro Sênior". */
export const nomeDoNivel = (nivel: number) => (nivel > 1 ? `Parceiro ${NIVEIS[nivel - 1].nome}` : 'Parceiro');
const contar = (n: number) => `${n} cliente${n === 1 ? '' : 's'}`;

/** `atual`: o nível de quem está logado, se for parceiro. */
export function NiveisParceiro({ atual }: { atual?: number | null }) {
  return (
    <section className="hub-sec" id="niveis">
      <div className="sec-head">
        <h2>Três níveis de parceiro, todos de graça</h2>
        <p className="sec-lead">A parceria é para empresas, do MEI à grande. Ninguém paga para entrar nem para subir: o nível muda sozinho com os clientes que você traz.</p>
      </div>
      <div className="mesa mesa-tres">
        {NIVEIS.map((n, i) => (
          <article key={n.nome} className={`mesa-plano${atual === i + 1 ? ' is-destaque' : ''}`}>
            <div className="mesa-topo"><div><h3>{n.nome}{atual === i + 1 && <span className="mesa-atual">Seu nível</span>}</h3><p>{n.como}</p></div></div>
            <div className="mesa-preco"><b>{n.percentual}%</b><span>da primeira compra de cada cliente</span></div>
            <ul>{n.ganha.map((g) => <li key={g}><Check className="icon" aria-hidden />{g}</li>)}</ul>
          </article>
        ))}
      </div>
      <p className="loja-nota">Conta cada cliente que fez a primeira compra pelo seu link e passou dos 7 dias sem pedir o dinheiro de volta.
        Se uma compra for devolvida depois, ela deixa de contar. A porcentagem nova vale para as próximas vendas.</p>
    </section>
  );
}

/** Uma linha com o nível e quanto falta para o próximo. `percentual`: o que a pessoa já recebe, que pode ser mais do que o nível dá. */
export function ProgressoNivel({ nivel, clientes, percentual }: { nivel: number; clientes: number; percentual: number }) {
  const proximo = NIVEIS[nivel];
  return (
    <p className="ind-nivel"><b>{nomeDoNivel(nivel)}</b>, com {contar(clientes)}.{' '}
      {proximo ? `${proximo.clientes - clientes === 1 ? 'Falta' : 'Faltam'} ${contar(proximo.clientes - clientes)} para o nível ${proximo.nome}${proximo.percentual > percentual ? `, com ${proximo.percentual}% de comissão` : ''}.`
        : 'É o nível mais alto.'}</p>
  );
}
