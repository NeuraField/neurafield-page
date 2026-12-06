/** Avisos rápidos no canto da tela (com som de notificação ou de erro). */
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CircleCheck, CircleX, Info, X } from 'lucide-react';
import { useSound } from './SoundContext';

type ToastType = 'info' | 'success' | 'error';
interface Toast { id: number; type: ToastType; message: string }

const Ctx = createContext<{ toast: (message: string, type?: ToastType) => void } | null>(null);

const ICONS = { info: Info, success: CircleCheck, error: CircleX };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);
  const { play } = useSound();

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback((message: string, type: ToastType = 'info') => {
    const id = ++seq.current;
    setToasts((t) => [...t.slice(-3), { id, type, message }]);
    play(type === 'error' ? 'error' : 'notify');
    setTimeout(() => dismiss(id), type === 'error' ? 6000 : 4000);
  }, [dismiss, play]);

  const value = useMemo(() => ({ toast }), [toast]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        <AnimatePresence initial={false}>
          {toasts.map((t) => {
            const Icon = ICONS[t.type];
            return (
              <motion.div key={t.id} layout className={`toast toast-${t.type}`}
                initial={{ opacity: 0, x: 40, scale: 0.96 }} animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 40, scale: 0.96, transition: { duration: 0.2 } }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}>
                <Icon className="icon" aria-hidden />
                <p>{t.message}</p>
                <button type="button" onClick={() => dismiss(t.id)} aria-label="Fechar aviso" data-sound="off"><X className="icon icon-sm" /></button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useToast precisa estar dentro de <ToastProvider>');
  return v.toast;
}
