/** Mapa de páginas do site. As páginas são carregadas sob demanda (cada uma vira um arquivo separado no build). */
import { Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import { ErroPagina } from './components/layout/ErroPagina';
import { carregarPagina } from './lib/carregarPagina';
import { RequireAuth } from './components/layout/RequireAuth';
import { usePrefs } from './context/PrefsContext';
import { config } from './lib/config';
import Hub from './pages/Hub'; // junto com o site: é a página que quase todo mundo abre primeiro

const Sobre = carregarPagina(() => import('./pages/Sobre'));
const Place = carregarPagina(() => import('./pages/Place'));
const Produto = carregarPagina(() => import('./pages/Produto'));
const Servicos = carregarPagina(() => import('./pages/Servicos'));
const Partners = carregarPagina(() => import('./pages/Partners'));
const Collaborators = carregarPagina(() => import('./pages/Collaborators'));
const Manager = carregarPagina(() => import('./pages/Manager'));
const NeuraBot = carregarPagina(() => import('./pages/manager/NeuraBot'));
const NeuraSheet = carregarPagina(() => import('./pages/manager/NeuraSheet'));
const NeuraWave = carregarPagina(() => import('./pages/manager/NeuraWave'));
const Neura = carregarPagina(() => import('./pages/manager/Neura'));
const PainelNF = carregarPagina(() => import('./pages/PainelNF'));
const PagamentoResultado = carregarPagina(() => import('./pages/PagamentoResultado'));
const Checkout = carregarPagina(() => import('./pages/Checkout'));
const NotFound = carregarPagina(() => import('./pages/NotFound'));
const Login = carregarPagina(() => import('./pages/auth/Login'));
const Cadastro = carregarPagina(() => import('./pages/auth/Cadastro'));
const RecuperarSenha = carregarPagina(() => import('./pages/auth/RecuperarSenha'));
const RedefinirSenha = carregarPagina(() => import('./pages/auth/RedefinirSenha'));
const Perfil = carregarPagina(() => import('./pages/conta/Perfil'));
const Acessibilidade = carregarPagina(() => import('./pages/conta/Acessibilidade'));
const Seguranca = carregarPagina(() => import('./pages/conta/Seguranca'));
const Pedidos = carregarPagina(() => import('./pages/conta/Pedidos'));
const Planos = carregarPagina(() => import('./pages/conta/Planos'));
const Termos = carregarPagina(() => import('./pages/legal/Termos'));
const Privacidade = carregarPagina(() => import('./pages/legal/Privacidade'));
const VerificarEmail = carregarPagina(() => import('./pages/auth/VerificarEmail'));

function Page({ children, auth }: { children: ReactNode; auth?: boolean }) {
  const fallback = <div className="empty" style={{ flex: 1 }}><Loader2 className="icon icon-lg spin" /></div>;
  const page = <Suspense fallback={fallback}>{children}</Suspense>;
  return auth ? <RequireAuth>{page}</RequireAuth> : page;
}

const router = createBrowserRouter([
  {
    element: <AppShell />,
    errorElement: <ErroPagina />,
    children: [
      { path: '/', element: <Page><Hub /></Page> },
      { path: '/sobre', element: <Page><Sobre /></Page> },
      { path: '/neuraplace', element: <Page><Place /></Page> },
      { path: '/planos', element: <Page><Planos /></Page> },
      { path: '/neurabot', element: <Page><Produto slug="neurabot" /></Page> },
      { path: '/neurasheet', element: <Page><Produto slug="neurasheet" /></Page> },
      { path: '/neurawave', element: <Page><Produto slug="neurawave" /></Page> },
      { path: '/servicos', element: <Page><Servicos /></Page> },
      { path: '/neurapartners', element: <Page><Partners /></Page> },
      { path: '/neuracollaborators', element: <Page><Collaborators /></Page> },
      { path: '/neuramanager', element: <Page><Manager /></Page> },
      { path: '/neuramanager/neurabot', element: <Page auth><NeuraBot /></Page> },
      { path: '/neuramanager/neurasheet', element: <Page auth><NeuraSheet /></Page> },
      { path: '/neuramanager/neurawave', element: <Page auth><NeuraWave /></Page> },
      { path: '/neuramanager/neura', element: <Page auth><Neura /></Page> },
      { path: '/nf-painel', element: <Page auth><PainelNF /></Page> },
      { path: '/checkout', element: <Page auth><Checkout /></Page> },
      { path: '/checkout/:pedidoId', element: <Page auth><Checkout /></Page> },
      { path: '/pagamento/:resultado', element: <Page auth><PagamentoResultado /></Page> },
      { path: '/conta', element: <Navigate to="/conta/perfil" replace /> },
      { path: '/conta/perfil', element: <Page auth><Perfil /></Page> },
      { path: '/conta/acessibilidade', element: <Page><Acessibilidade /></Page> },
      { path: '/conta/seguranca', element: <Page auth><Seguranca /></Page> },
      { path: '/conta/pedidos', element: <Page auth><Pedidos /></Page> },
      { path: '/conta/planos', element: <Navigate to="/planos" replace /> }, // endereço antigo (e-mails e links já enviados)
      { path: '/termos', element: <Page><Termos /></Page> },
      { path: '/privacidade', element: <Page><Privacidade /></Page> },
      { path: '*', element: <Page><NotFound /></Page> },
    ],
  },
  { path: '/login', element: <Page><Login /></Page> },
  { path: '/cadastro', element: <Page><Cadastro /></Page> },
  { path: '/recuperar-senha', element: <Page><RecuperarSenha /></Page> },
  { path: '/redefinir-senha', element: <Page><RedefinirSenha /></Page> },
  { path: '/verificar-email', element: <Page><VerificarEmail /></Page> },
], { basename: config.BASE.replace(/\/$/, '') || '/' });

export default function App() {
  const { prefs } = usePrefs();
  return (
    <MotionConfig reducedMotion={prefs.reduceMotion ? 'always' : 'user'}>
      <RouterProvider router={router} />
    </MotionConfig>
  );
}
