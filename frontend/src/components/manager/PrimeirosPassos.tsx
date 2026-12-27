/**
 * Guia de quem acabou de entrar: três passos até o produto funcionar de verdade. Some sozinho quando tudo está feito.
 * Segue um produto só (o primeiro que a pessoa tem), para ninguém começar por três lugares ao mesmo tempo.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronRight, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { useAuth } from '../../context/AuthContext';
import { api, ApiError } from '../../lib/api';
import type { ProdutoNeura } from '../../lib/neuraflow';

interface Passo { titulo: string; texto: string; to: string }
interface Guia { produto: ProdutoNeura; passos: Passo[]; feitos: () => Promise<boolean[]> }

/** 404 = "ainda não existe": o passo está por fazer. Qualquer outro erro sobe, e o guia não aparece com informação errada. */
const existe = <T,>(p: Promise<T>, teste: (r: T) => boolean) =>
  p.then(teste).catch((e: unknown) => { if (e instanceof ApiError && e.status === 404) return false; throw e; });

const GUIAS: Guia[] = [
  {
    produto: 'neurabot',
    passos: [
      { titulo: 'Conte sobre o seu negócio', texto: 'Horários, preços e entrega, do jeito que você explicaria para um funcionário novo.', to: '/neuramanager/neurabot' },
      { titulo: 'Faça uma pergunta de teste', texto: 'Converse como se fosse um cliente e ajuste o que não gostar.', to: '/neuramanager/neurabot?aba=testar' },
      { titulo: 'Coloque para atender', texto: 'No seu site, com uma linha de código, ou no Telegram.', to: '/neuramanager/neurabot?aba=canais' },
    ],
    feitos: () => Promise.all([
      existe(api.neuraflow.bot.config(), (c) => Boolean(c.base_conhecimento.trim())),
      existe(api.neuraflow.bot.conversas(), (l) => l.length > 0),
      Promise.all([existe(api.neuraflow.bot.widget(), (w) => w.ativo), api.neuraflow.canais.listar()])
        .then(([site, canais]) => site || canais.some((c) => c.tipo === 'telegram' || c.tipo === 'whatsapp')),
    ]),
  },
  {
    produto: 'neurawave',
    passos: [
      { titulo: 'Conte sobre a sua marca', texto: 'O que você vende, para quem e como gosta de falar.', to: '/neuramanager/neurawave?aba=marca' },
      { titulo: 'Peça os primeiros posts', texto: 'Diga o tema e receba legenda, hashtags e roteiro para revisar.', to: '/neuramanager/neurawave' },
    ],
    feitos: () => Promise.all([
      api.neuraflow.preferencias.ler<{ negocio: string }>('neurawave').then((m) => Boolean(m.negocio?.trim())),
      api.neuraflow.metricas('neurawave', 90).then((m) => (m.totais.planos_gerados ?? 0) > 0),
    ]),
  },
  {
    produto: 'neurasheet',
    passos: [
      { titulo: 'Envie uma planilha', texto: 'Ou peça para a IA criar uma do zero. O original nunca é alterado sem você pedir.', to: '/neuramanager/neurasheet' },
    ],
    feitos: () => api.neuraflow.sheet.planilhas().then((l) => [l.itens.length > 0]),
  },
];

export function PrimeirosPassos() {
  const { user } = useAuth();
  const chave = `nf_passos_${user?.id}`;
  const guia = GUIAS.find((g) => user?.produtos.includes(g.produto));
  const [feitos, setFeitos] = useState<boolean[] | null>(null);
  const [escondido, setEscondido] = useState(() => localStorage.getItem(chave) === 'x');

  useEffect(() => {
    if (!guia || escondido) return;
    let vale = true;
    guia.feitos().then((f) => { if (vale) setFeitos(f); }).catch(() => { /* produtos fora do ar: sem guia, o resto da tela funciona */ });
    return () => { vale = false; };
  }, [guia, escondido]);

  if (!guia || escondido || !feitos || feitos.every(Boolean)) return null;
  const esconder = () => { try { localStorage.setItem(chave, 'x'); } catch { /* modo privado */ } setEscondido(true); };
  const proximo = feitos.indexOf(false);
  return (
    <section className="panel passos-guia" aria-label="Primeiros passos">
      <div className="row-between">
        <div><h2>Primeiros passos</h2>
          <p className="card-text">{feitos.filter(Boolean).length} de {feitos.length} feitos</p></div>
        <Button variant="text" size="sm" icon aria-label="Esconder os primeiros passos" onClick={esconder}><X className="icon" /></Button>
      </div>
      <ol>
        {guia.passos.map((p, i) => (
          <li key={p.titulo} className={feitos[i] ? 'is-feito' : i === proximo ? 'is-proximo' : undefined}>
            <Link to={p.to}>
              <span className="passos-guia-num" aria-hidden>{feitos[i] ? <Check className="icon icon-sm" /> : i + 1}</span>
              <span><strong>{p.titulo}{feitos[i] && <span className="sr-only"> (feito)</span>}</strong><small>{p.texto}</small></span>
              <ChevronRight className="icon icon-sm" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
