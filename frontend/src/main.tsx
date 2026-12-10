import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ServidorAcordando } from './components/ui/ServidorAcordando';
import { acordarApi } from './lib/api';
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

acordarApi();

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
