/** Mapa de páginas do site. As páginas são carregadas sob demanda (cada uma vira um arquivo separado no build). */
import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import { RequireAuth } from './components/layout/RequireAuth';
import { usePrefs } from './context/PrefsContext';
import { config } from './lib/config';

const Hub = lazy(() => import('./pages/Hub'));
const Place = lazy(() => import('./pages/Place'));
const Partners = lazy(() => import('./pages/Partners'));
const Collaborators = lazy(() => import('./pages/Collaborators'));
const Manager = lazy(() => import('./pages/Manager'));
const NeuraBot = lazy(() => import('./pages/manager/NeuraBot'));
const NeuraSheet = lazy(() => import('./pages/manager/NeuraSheet'));
const NeuraWave = lazy(() => import('./pages/manager/NeuraWave'));
const Neura = lazy(() => import('./pages/manager/Neura'));
const PainelNF = lazy(() => import('./pages/PainelNF'));
const PagamentoResultado = lazy(() => import('./pages/PagamentoResultado'));
const Checkout = lazy(() => import('./pages/Checkout'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Login = lazy(() => import('./pages/auth/Login'));
const Cadastro = lazy(() => import('./pages/auth/Cadastro'));
const RecuperarSenha = lazy(() => import('./pages/auth/RecuperarSenha'));
const RedefinirSenha = lazy(() => import('./pages/auth/RedefinirSenha'));
const Perfil = lazy(() => import('./pages/conta/Perfil'));
const Acessibilidade = lazy(() => import('./pages/conta/Acessibilidade'));
const Seguranca = lazy(() => import('./pages/conta/Seguranca'));
const Pedidos = lazy(() => import('./pages/conta/Pedidos'));
const Planos = lazy(() => import('./pages/conta/Planos'));
const ApiKeys = lazy(() => import('./pages/conta/ApiKeys'));
const Plugins = lazy(() => import('./pages/conta/Plugins'));
const Termos = lazy(() => import('./pages/legal/Termos'));
const Privacidade = lazy(() => import('./pages/legal/Privacidade'));
const VerificarEmail = lazy(() => import('./pages/auth/VerificarEmail'));

function Page({ children, auth }: { children: ReactNode; auth?: boolean }) {
  const fallback = <div className="empty" style={{ flex: 1 }}><Loader2 className="icon icon-lg spin" /></div>;
  const page = <Suspense fallback={fallback}>{children}</Suspense>;
  return auth ? <RequireAuth>{page}</RequireAuth> : page;
}

const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { path: '/', element: <Page><Hub /></Page> },
      { path: '/neuraplace', element: <Page><Place /></Page> },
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
      { path: '/conta/planos', element: <Page><Planos /></Page> },
      { path: '/conta/api-keys', element: <Page auth><ApiKeys /></Page> },
      { path: '/conta/plugins', element: <Page auth><Plugins /></Page> },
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
