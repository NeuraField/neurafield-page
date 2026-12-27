import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Bell } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { dateTime } from '../../lib/format';
import type { Aviso } from '../../lib/neura';

/** Intervalo mínimo entre consultas: perguntar sem parar manteria o banco acordado à toa. */
const ESPERA_MS = 5 * 60_000;

/** Avisos da conta: alguém pediu atendente, um post não saiu, os créditos estão acabando. */
export function Sino() {
  const { user, loading, isDemo } = useAuth();
  const [open, setOpen] = useState(false);
  const [itens, setItens] = useState<Aviso[] | null>(null);
  const [naoLidas, setNaoLidas] = useState(0);
  const [erro, setErro] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const ultima = useRef(0);
  const conta = user && !loading && !isDemo ? user.id : null;
  const contaAtual = useRef(conta);
  contaAtual.current = conta;

  const buscar = useCallback(async (forcar = false) => {
    if (!conta || (!forcar && Date.now() - ultima.current < ESPERA_MS)) return;
    ultima.current = Date.now();
    setErro(false);
    try {
      const r = await api.notificacoes.listar();
      if (contaAtual.current !== conta) return;   // trocou de conta enquanto a resposta vinha
      setItens(r.itens); setNaoLidas(r.naoLidas);
    } catch { if (contaAtual.current === conta) setErro(true); }
  }, [conta]);

  // Ao abrir a página (ou trocar de conta) e ao voltar para a aba
  useEffect(() => {
    ultima.current = 0; setItens(null); setNaoLidas(0); setOpen(false);
    buscar();
    const aoVoltar = () => { if (document.visibilityState === 'visible') buscar(); };
    document.addEventListener('visibilitychange', aoVoltar);
    return () => document.removeEventListener('visibilitychange', aoVoltar);
  }, [buscar]);

  useEffect(() => {
    if (!open) {
      if (!naoLidas) setItens((l) => l && l.map((n) => ({ ...n, lida: true })));   // já foram vistos
      return;
    }
    const onDoc = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lista aberta e carregada = avisos lidos. O ponto de "novo" fica na tela até fechar.
  useEffect(() => {
    if (!open || !itens || !naoLidas) return;
    api.notificacoes.marcarLidas().then(() => setNaoLidas(0)).catch(() => { /* continua como não lido */ });
  }, [open, itens, naoLidas]);

  if (!conta) return null;

  const fechar = () => setOpen(false);
  const alternar = () => {
    if (open) { fechar(); return; }
    setOpen(true);
    // Quem abre quer ver o que há de novo agora (e "lido" só vale para o que apareceu na lista)
    if (erro || Date.now() - ultima.current > 30_000) { setItens(null); buscar(true); }
  };

  return (
    <div className="account sino" ref={root}
      onKeyDown={(e) => { if (e.key === 'Escape' && open) { fechar(); btn.current?.focus(); } }}
      onBlur={(e) => { if (open && e.relatedTarget && !root.current?.contains(e.relatedTarget as Node)) fechar(); }}>
      <button ref={btn} type="button" className="btn btn-ghost btn-icon" aria-expanded={open} aria-controls="nf-avisos"
        aria-label={naoLidas ? `Avisos: ${naoLidas} ${naoLidas === 1 ? 'novo' : 'novos'}` : 'Avisos'} onClick={alternar}>
        <Bell className="icon" aria-hidden />
        {naoLidas > 0 && <span className="sino-conta" aria-hidden>{naoLidas > 9 ? '9+' : naoLidas}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div id="nf-avisos" className="popover" role="region" aria-label="Avisos"
            initial={{ opacity: 0, scale: 0.96, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: -6 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}>
            <strong className="sino-titulo">Avisos</strong>
            {erro ? (
              <div className="sino-vazio" role="alert">
                <p>Não foi possível carregar os avisos.</p>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => buscar(true)}>Tentar de novo</button>
              </div>
            ) : !itens ? (
              <div className="sino-vazio" role="status">Carregando...</div>
            ) : !itens.length ? (
              <div className="sino-vazio"><p>Nenhum aviso por enquanto. Quando um cliente pedir atendente, um post não sair ou seus créditos estiverem acabando, você vê aqui.</p></div>
            ) : (
              <ul className="sino-lista">
                {itens.map((n) => {
                  const corpo = (
                    <span>
                      <strong>{n.titulo}{!n.lida && <span className="sino-novo">Novo</span>}</strong>
                      <small>{n.texto}</small>
                      <small className="sino-data">{dateTime(n.criadoEm)}</small>
                    </span>
                  );
                  return (
                    <li key={n.id}>
                      {n.link ? <Link className="menu-item" to={n.link} onClick={fechar}>{corpo}</Link> : <div className="menu-item">{corpo}</div>}
                    </li>
                  );
                })}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
