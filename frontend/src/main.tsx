import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ServidorAcordando } from './components/ui/ServidorAcordando';
import { acordarApi } from './lib/api';
import { recarregarPorVersaoNova } from './lib/carregarPagina';
import { guardarOrigem } from './lib/origem';
import { AuthProvider } from './context/AuthContext';
import { PrefsProvider } from './context/PrefsContext';
import { SoundProvider } from './context/SoundContext';
import { ToastProvider } from './context/ToastContext';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/pages.css';
import './styles/soft.css';
import './styles/marca.css';
import './styles/hub-nf.css';
import './styles/home.css';
import './styles/widget.css';
import './styles/bot.css';
import './styles/wave.css';
import './styles/sheet.css';
import './styles/pagamento.css';
import './styles/conta.css';
import './styles/loja.css';

acordarApi();
guardarOrigem();

// O Vite avisa quando um arquivo de uma versão antiga do site sumiu (deploy novo): recarrega uma vez.
window.addEventListener('vite:preloadError', (e) => { if (recarregarPorVersaoNova()) e.preventDefault(); });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PrefsProvider>
      <SoundProvider>
        <ToastProvider>
          <AuthProvider>
            <App />
            <ServidorAcordando />
          </AuthProvider>
        </ToastProvider>
      </SoundProvider>
    </PrefsProvider>
  </StrictMode>,
);
