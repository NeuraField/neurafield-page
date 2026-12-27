/**
 * O que ver quando o teste ou o plano acabou. Não é a tela de quem nunca comprou:
 * a pessoa já criou coisas aqui, precisa saber que nada sumiu, como voltar e como levar os dados dela.
 */
import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '../ui/Button';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { salvarArquivo } from '../../lib/format';
import type { User } from '../../lib/types';

/** Já teve teste ou plano, e nenhum dos dois vale mais. */
export const acessoEncerrado = (u: User | null) => Boolean(u && !u.temAcessoManager && (u.testeUsado || u.plano !== 'gratuito'));

export const tituloEncerrado = (u: User | null) =>
  ({ teste: 'Seu teste grátis terminou', gratuito: 'Seu acesso aos produtos terminou' }[u?.plano || ''] || 'Seu plano terminou');

export function AcoesEncerrado() {
  const toast = useToast();
  const [baixando, setBaixando] = useState(false);
  const baixar = async () => {
    setBaixando(true);
    try {
      const { blob, nome } = await api.seguranca.exportar();
      salvarArquivo(blob, nome);
      if (nome.includes('sem-produtos')) toast('Baixamos os dados da conta, mas não conseguimos buscar os dos produtos. Tente de novo em alguns minutos.', 'error');
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBaixando(false); }
  };
  return (
    <>
      <p className="card-text" style={{ fontSize: 15.5, maxWidth: 480 }}>
        Está tudo guardado: nada do que você criou foi apagado. Assine um plano para voltar a usar de onde parou.
      </p>
      <div className="row" style={{ justifyContent: 'center' }}>
        <Button size="lg" to="/planos">Escolher um plano</Button>
        <Button size="lg" variant="ghost" loading={baixando} onClick={baixar}><Download className="icon" /> Baixar meus dados</Button>
      </div>
      {baixando && <p className="card-text" role="status">Juntando seus dados. Pode levar até um minuto.</p>}
    </>
  );
}
