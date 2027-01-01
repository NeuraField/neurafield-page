/**
 * Aba Comissões do Painel da NF: quanto cada parceiro e cada pessoa que indica tem para receber e as vendas que eles trouxeram.
 * O site não paga ninguém: a equipe marca aqui (a API confere na hora se nada foi cancelado) e paga por fora em seguida.
 * Só o dono muda a porcentagem.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../ui/Button';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { date, money } from '../../lib/format';
import type { PainelComissoes as Dados, PessoaIndica } from '../../lib/neura';
import { situacaoDaVenda } from './Comissao';
import { nomeDoNivel } from './Niveis';

const PAPEIS = { parceiro: 'Parceiro', colaborador: 'Indique e ganhe', equipe: 'Equipe da NF' } as const;

/** De 5 em 5 dentro da faixa da pessoa, mais a porcentagem que ela já tem. */
const opcoes = ({ min, max }: { min: number; max: number }, atual: number) => {
  const lista = [atual];
  for (let p = min; p <= max; p += 5) lista.push(p);
  return [...new Set(lista)].sort((a, b) => a - b);
};

/** Só grava no "Salvar": pelo teclado, o campo passa por cada opção, e a venda feita nesse meio-tempo ficaria com a errada. */
function Percentual({ p, ocupado, salvar }: { p: PessoaIndica; ocupado: boolean; salvar: (novo: number) => void }) {
  const atual = p.percentual!;
  const [novo, setNovo] = useState(atual);
  const campo = useRef<HTMLSelectElement>(null);
  useEffect(() => { setNovo(atual); }, [atual]);
  return (
    <div className="row" style={{ gap: 10 }}>
      <select ref={campo} className="input" style={{ width: 'auto' }} value={novo} aria-label={`Comissão de ${p.nome}`} onChange={(e) => setNovo(Number(e.target.value))}>
        {opcoes(p.faixa!, atual).map((x) => <option key={x} value={x}>{x}%</option>)}
      </select>
      {novo !== atual && <Button size="sm" disabled={ocupado} aria-label={`Salvar ${novo}% para ${p.nome}`}
        onClick={() => { campo.current?.focus(); salvar(novo); }}>Salvar</Button>}
    </div>
  );
}

export function PainelComissoes({ mudaPercentual, onMudou }: { mudaPercentual: boolean; onMudou: () => void }) {
  const toast = useToast();
  const [d, setD] = useState<Dados | null>(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const carregar = useCallback(() => api.painel.comissoes().then((r) => { setErro(''); setD(r); }, (e) => setErro((e as Error).message)), []);
  useEffect(() => { void carregar(); }, [carregar]);

  const fazer = async (acao: () => Promise<unknown>, aviso: string) => {
    setOcupado(true);
    try { await acao(); toast(aviso, 'success'); onMudou(); }
    catch (e) { toast((e as Error).message, 'error'); }
    await carregar();   // também quando falha: a lista pode ter mudado
    setOcupado(false);
  };
  const pagar = (p: PessoaIndica) => {
    if (!confirm(`Marcar ${money(p.a_pagar)} como pago a ${p.nome}?\n\nO site confere se nenhuma dessas vendas foi cancelada. Pague logo depois de marcar. Se não der certo, use "Desfazer" na lista de vendas. O valor entra nas despesas deste mês.`)) return;
    void fazer(() => api.painel.marcarComissoes(p.idsAPagar, true), `Marcado. Agora pague ${money(p.a_pagar)} a ${p.nome}.`);
  };

  return (
    <>
      {erro && <div className="notice notice-error" role="alert"><p style={{ flex: 1 }}>{erro}</p>
        <Button size="sm" variant="ghost" onClick={() => void carregar()}>Tentar de novo</Button></div>}
      <div className="panel">
        <h2>Quem indica clientes</h2>
        <p className="card-text" style={{ margin: 0 }}>Cada pessoa recebe uma parte da primeira compra de cada cliente que trouxe: no Indique e ganhe, de 10% a 30%; parceiro, 20%, 35% ou 50%, e o nível sobe sozinho com 3 e 10 clientes.
          O valor só passa para “A pagar” depois dos 7 dias de desistência. O site não paga ninguém: marque aqui e pague por fora em seguida.
          Você pode dar a alguém mais do que o nível dá, e a mudança só vale para as próximas vendas.</p>
        {!d && !erro && <div className="skeleton" role="status" aria-label="Carregando" style={{ height: 120 }} />}
        {d && !d.pessoas.length && <p className="card-text">Ninguém criou um link de indicação ainda. Cada um cria o seu no NeuraPartners.</p>}
        {d && d.pessoas.length > 0 && (
          <div className="table-wrap"><table className="table table-planos">
            <thead><tr><th scope="col">Pessoa</th><th scope="col">Recebe</th><th scope="col">Contas criadas</th><th scope="col">Vendas</th>
              <th scope="col">No prazo</th><th scope="col">A pagar</th><th scope="col">Já pago</th></tr></thead>
            <tbody>{d.pessoas.map((p) => (
              <tr key={p.id}>
                <th scope="row">{p.nome}<div className="card-text" style={{ fontSize: 12.5, fontWeight: 400 }}>
                  {p.email && <a className="link" href={`mailto:${p.email}`}>{p.email}</a>}
                  {p.email && !p.emailConfirmado && <div>E-mail não confirmado: confira com a pessoa antes de pagar.</div>}
                  <div>{p.ativa ? `${p.nivel ? `${nomeDoNivel(p.nivel)}, ${p.clientes} cliente${p.clientes === 1 ? '' : 's'}` : PAPEIS[p.papel]}${p.codigo ? '' : ', sem link ainda'}` : p.a_pagar + p.aguardando > 0 && 'O contato está em Suporte.'}</div></div></th>
                <td data-plano="Recebe">{!p.ativa || !p.faixa || !p.percentual ? '-' : !mudaPercentual ? `${p.percentual}%`
                  : <Percentual p={p} ocupado={ocupado} salvar={(novo) => void fazer(() => api.painel.percentualComissao(p.id, novo), `${p.nome}: ${novo}% a partir da próxima venda.`)} />}</td>
                <td data-plano="Contas criadas">{p.cadastros}</td><td data-plano="Vendas">{p.vendas}</td><td data-plano="No prazo">{money(p.aguardando)}</td>
                <td data-plano="A pagar"><div className="row" style={{ gap: 10 }}>{money(p.a_pagar)}
                  {p.idsAPagar.length > 0 && <Button size="sm" variant="ghost" disabled={ocupado} aria-label={`Marcar como paga a comissão de ${p.nome}`} onClick={() => pagar(p)}>Marcar como paga</Button>}</div></td>
                <td data-plano="Já pago">{money(p.paga)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {d && d.vendas.length > 0 && (
        <div className="panel">
          <h2>Vendas que vieram por indicação</h2>
          <p className="card-text" style={{ margin: 0 }}>Quem indicou não vê o nome nem o e-mail do cliente. Confira aqui se algo parece combinado antes de pagar.</p>
          <div className="table-wrap"><table className="table table-planos">
            <thead><tr><th scope="col">Compra</th><th scope="col">Data</th><th scope="col">Cliente</th><th scope="col">Quem indicou</th><th scope="col">Pagou</th>
              <th scope="col">Comissão</th><th scope="col">Situação</th></tr></thead>
            <tbody>{d.vendas.map((v) => {
              const [cor, texto] = situacaoDaVenda(v, true);
              return (
                <tr key={v.id}><th scope="row">{v.itens}</th><td data-plano="Data" style={{ whiteSpace: 'nowrap' }}>{date(v.em)}</td>
                  <td data-plano="Cliente">{v.cliente}{v.clienteEmail && <div className="card-text" style={{ fontSize: 12.5 }}>{v.clienteEmail}</div>}</td>
                  <td data-plano="Quem indicou">{v.quem}</td><td data-plano="Pagou">{money(v.base)}</td><td data-plano="Comissão">{money(v.valor)} ({v.percentual}%)</td>
                  <td data-plano="Situação" style={{ gridColumn: '1 / -1' /* no celular, a linha é uma grade */ }}><div className="row" style={{ gap: 10 }}><span className={`tag ${cor}`}>{texto}</span>
                    {v.pagaEm && <Button size="sm" variant="text" disabled={ocupado} aria-label={`Desfazer o pagamento a ${v.quem}: ${v.itens}`} onClick={() => {
                      if (confirm(`Desfazer o pagamento de ${money(v.valor)} a ${v.quem}? O valor sai das despesas.`)) {
                        void fazer(() => api.painel.marcarComissoes([v.id], false), 'Pagamento desfeito.');
                      }
                    }}>Desfazer</Button>}</div></td></tr>
              );
            })}</tbody>
          </table></div>
        </div>
      )}
    </>
  );
}
