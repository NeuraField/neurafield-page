/**
 * Tour de boas-vindas (estilo Trello): escurece a tela, destaca uma parte do site e explica num balão.
 *
 * - Abre sozinho no primeiro login de cada conta (fica salvo no navegador: nf.tour.v1.<id do usuário>), só no início e no
 *   NeuraManager: nunca por cima de um pagamento.
 * - Pode ser aberto de novo pelo menu da conta ("Ver o tour de novo"), que dispara o evento `nf:tour`.
 * - Cada passo aponta para um elemento com `data-tour="..."`. Se ele não estiver visível
 *   (ex.: menu lateral fechado no celular), o passo é pulado.
 * - Teclado: → / Enter avança, ← volta, Esc fecha.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { local } from '../../lib/guardado';

interface Passo {
  alvo?: string;            // valor de data-tour; sem alvo = balão no meio da tela
  titulo: string;
  texto: string;
  lado?: 'direita' | 'baixo' | 'cima';
}

const PASSOS = (nome: string): Passo[] => [
  { titulo: `Que bom ter você aqui, ${nome}!`,
    texto: 'Em menos de um minuto eu te mostro onde fica cada coisa. Se preferir explorar sozinho, é só pular.' },
  { alvo: 'menu', lado: 'baixo', titulo: 'O menu fica aqui',
    texto: 'Toque neste botão para ver todas as áreas da NeuraField: loja, parceiros e o seu painel.' },
  { alvo: 'nav:/neuraplace', lado: 'direita', titulo: 'Aqui você escolhe as ferramentas',
    texto: 'No NeuraPlace estão o NeuraBot (atende seus clientes), a NeuraSheet (cuida das planilhas) e a NeuraWave (cria os posts das redes sociais).' },
  { alvo: 'nav:/neuramanager', lado: 'direita', titulo: 'Seu painel de controle',
    texto: 'O cadeado some com o teste grátis ou depois da compra. É aqui que você configura e acompanha tudo.' },
  { alvo: 'busca', lado: 'baixo', titulo: 'Não achou algo? Pesquise',
    texto: 'Digite o que você procura, como "planos" ou "senha". No computador, o atalho Ctrl + K abre a busca de qualquer tela.' },
  { alvo: 'conta', lado: 'baixo', titulo: 'Sua conta',
    texto: 'Perfil, senha, pedidos e a aparência do site: dá para aumentar a letra, trocar as cores ou usar o tema claro.' },
  { alvo: 'ajuda', lado: 'cima', titulo: 'Ficou com dúvida? Chama a gente',
    texto: 'O botão Ajuda responde na hora as perguntas mais comuns e, se precisar, te coloca em contato com a equipe.' },
];

const chave = (id: string) => `nf.tour.v1.${id}`;
export const abrirTour = () => window.dispatchEvent(new Event('nf:tour'));

function elementoVisivel(alvo?: string): HTMLElement | null {
  if (!alvo) return null;
  const el = document.querySelector<HTMLElement>(`[data-tour="${alvo}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const visivel = r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth && getComputedStyle(el).visibility !== 'hidden';
  return visivel ? el : null;
}

const ABRE_SOZINHO = new Set(['/', '/neuramanager']);
const BALAO_L = 320;
const GAP = 14;

export function Tour() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [passos, setPassos] = useState<Passo[] | null>(null);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const balao = useRef<HTMLDivElement>(null);
  const [alturaBalao, setAlturaBalao] = useState(180);

  const iniciar = useCallback(() => {
    if (!user) return;
    // Só os passos cujo alvo existe e está visível agora (o "menu" só aparece no celular, a lateral só no computador)
    const lista = PASSOS(user.nome.split(' ')[0]).filter((p) => !p.alvo || elementoVisivel(p.alvo));
    setI(0); setPassos(lista);
  }, [user]);

  const fechar = useCallback(() => setPassos(null), []);

  // Primeiro login: abre sozinho uma vez. Já fica marcado como visto ao abrir (recarregar a página não repete)
  const id = user?.id;
  const abrir = useRef(iniciar);
  abrir.current = iniciar;
  const visto = useRef('');   // com o armazenamento bloqueado, vale até recarregar a página
  useEffect(() => {
    if (!id || !ABRE_SOZINHO.has(pathname) || visto.current === id || local.ler(chave(id))) return;
    const t = setTimeout(() => { visto.current = id; local.gravar(chave(id), new Date().toISOString()); abrir.current(); }, 900);
    return () => clearTimeout(t);
  }, [id, pathname]);

  useEffect(() => {
    window.addEventListener('nf:tour', iniciar);
    return () => window.removeEventListener('nf:tour', iniciar);
  }, [iniciar]);

  const passo = passos?.[i];

  // Mede o alvo e acompanha rolagem e redimensionamento
  useLayoutEffect(() => {
    if (!passo) return;
    const el = elementoVisivel(passo.alvo);
    if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const medir = () => setRect(elementoVisivel(passo.alvo)?.getBoundingClientRect() ?? null);
    medir();
    const t = setTimeout(medir, 350);
    addEventListener('resize', medir); addEventListener('scroll', medir, true);
    return () => { clearTimeout(t); removeEventListener('resize', medir); removeEventListener('scroll', medir, true); };
  }, [passo]);

  useLayoutEffect(() => {
    if (balao.current) setAlturaBalao(balao.current.offsetHeight);
    balao.current?.focus();
  }, [i, passos]);

  useEffect(() => {
    if (!passos) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar();
      if (e.key === 'ArrowRight') setI((n) => Math.min(n + 1, passos.length - 1));
      if (e.key === 'ArrowLeft') setI((n) => Math.max(n - 1, 0));
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [passos, fechar]);

  if (!passos || !passo) return null;

  const ultimo = i === passos.length - 1;
  const largura = Math.min(BALAO_L, innerWidth - 24);
  const pad = 6;
  let pos: React.CSSProperties = { left: (innerWidth - largura) / 2, top: Math.max(24, (innerHeight - alturaBalao) / 2) };
  let seta: string | null = null;

  if (rect) {
    const limitarX = (x: number) => Math.min(Math.max(12, x), innerWidth - largura - 12);
    const limitarY = (y: number) => Math.min(Math.max(12, y), innerHeight - alturaBalao - 12);
    let lado = passo.lado ?? 'baixo';
    if (lado === 'direita' && rect.right + GAP + largura > innerWidth) lado = 'baixo';
    if (lado === 'baixo' && rect.bottom + GAP + alturaBalao > innerHeight) lado = 'cima';
    if (lado === 'direita') pos = { left: rect.right + pad + GAP, top: limitarY(rect.top + rect.height / 2 - 40) };
    if (lado === 'baixo') pos = { left: limitarX(rect.left + rect.width / 2 - largura / 2), top: rect.bottom + pad + GAP };
    if (lado === 'cima') pos = { left: limitarX(rect.right - largura), top: rect.top - pad - GAP - alturaBalao };
    seta = lado;
    // A seta aponta para o centro do alvo
    const setaX = Math.min(Math.max(18, rect.left + rect.width / 2 - (pos.left as number)), largura - 18);
    const setaY = Math.min(Math.max(18, rect.top + rect.height / 2 - (pos.top as number)), alturaBalao - 18);
    pos = { ...pos, ['--seta-x' as string]: `${setaX}px`, ['--seta-y' as string]: `${setaY}px` };
  }

  return (
    <div className="tour" role="presentation">
      {rect
        ? <div className="tour-spot" style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
        : <div className="tour-escuro" />}
      <div ref={balao} className="tour-balao" data-seta={seta ?? undefined} role="dialog" aria-modal="true"
        aria-labelledby="tour-titulo" aria-describedby="tour-texto" tabIndex={-1} style={{ ...pos, width: largura }}>
        <p className="tour-passo">{i + 1} de {passos.length}</p>
        <h2 id="tour-titulo" className="tour-titulo">{passo.titulo}</h2>
        <p id="tour-texto" className="tour-texto">{passo.texto}</p>
        <div className="tour-acoes">
          {!ultimo && <button type="button" className="tour-pular" onClick={fechar}>Pular tour</button>}
          <span className="tour-espaco" />
          {i > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setI(i - 1)}>Voltar</button>}
          <button type="button" className="btn btn-primary btn-sm" data-sound="click"
            onClick={() => (ultimo ? fechar() : setI(i + 1))}>
            {i === 0 ? 'Me mostra' : ultimo ? 'Entendi, vamos lá' : 'Próximo'}
          </button>
        </div>
      </div>
    </div>
  );
}
