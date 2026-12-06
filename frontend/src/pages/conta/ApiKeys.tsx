import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Copy, Plus, TriangleAlert } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Reveal } from '../../components/ui/Reveal';
import { useSound } from '../../context/SoundContext';
import { useToast } from '../../context/ToastContext';

/** Lista local de exemplo. Quando o backend existir: GET/POST/DELETE /api-keys (rotas reservadas). */
interface Key { id: number; nome: string; fim: string; prefixo: string; dominio: string; uso: string }
const PERMS = [['read', 'Leitura'], ['write', 'Escrita'], ['admin', 'Administração']] as const;

export default function ApiKeys() {
  const toast = useToast();
  const { play } = useSound();
  const [aberto, setAberto] = useState(false);
  const [perms, setPerms] = useState<string[]>(['read']);
  const [keys, setKeys] = useState<Key[]>([
    { id: 1, nome: '[Integração do site]', fim: 'a91f', prefixo: 'nf_live_', dominio: 'meusite.com', uso: 'Hoje' },
    { id: 2, nome: '[Loja online]', fim: '3c07', prefixo: 'nf_live_', dominio: 'loja.exemplo.com', uso: 'Ontem' },
    { id: 3, nome: '[Ambiente de testes]', fim: '7be2', prefixo: 'nf_test_', dominio: 'localhost', uso: 'Nunca usada' },
  ]);

  const criar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget;
    if (!f.reportValidity()) { play('error'); return; }
    const data = new FormData(f);
    setKeys((k) => [{ id: Date.now(), nome: String(data.get('nome')), fim: Math.random().toString(16).slice(2, 6), prefixo: 'nf_live_',
      dominio: String(data.get('dominio')).replace(/^https?:\/\//, ''), uso: 'Nunca usada' }, ...k]);
    f.reset(); setAberto(false); play('submit');
    toast('Chave criada (simulação). No backend real, a chave completa aparece só agora.', 'success');
  };

  return (
    <div className="content" style={{ maxWidth: 1080 }}>
      <Reveal className="row-between" style={{ alignItems: 'flex-end' }}>
        <div><h1 className="h1-settings">API Keys</h1>
          <p className="card-text" style={{ fontSize: 15, marginTop: 6, maxWidth: 560 }}>Crie chaves para conectar a NeuraField a outros sites e sistemas que você autorizar.</p></div>
        <Button aria-expanded={aberto} onClick={() => setAberto((a) => !a)}><Plus className="icon" />Criar nova chave</Button>
      </Reveal>

      <AnimatePresence>
        {aberto && (
          <motion.form className="panel" onSubmit={criar} noValidate style={{ borderColor: 'color-mix(in srgb, var(--accent) 45%, var(--border))', overflow: 'hidden' }}
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <h2>Nova chave de API</h2>
            <div className="form-grid">
              <div className="field"><label htmlFor="kname">Nome da chave</label><input id="kname" name="nome" className="input" required placeholder="Ex.: Integração do meu site" autoFocus /></div>
              <div className="field"><label htmlFor="kdomain">Site permitido</label><input id="kdomain" name="dominio" className="input" type="url" required placeholder="https://meusite.com" /></div>
            </div>
            <fieldset className="field" style={{ border: 0 }}><legend style={{ marginBottom: 10 }}>Permissões</legend>
              <div className="chips">
                {PERMS.map(([k, l]) => (
                  <button key={k} type="button" className="chip" aria-pressed={perms.includes(k)}
                    onClick={() => setPerms((p) => p.includes(k) ? p.filter((x) => x !== k) : [...p, k])}>
                    {perms.includes(k) && <span className="chip-bg" />}{l}</button>
                ))}
              </div></fieldset>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <Button variant="ghost" onClick={() => setAberto(false)}>Cancelar</Button><Button type="submit">Gerar chave</Button></div>
          </motion.form>
        )}
      </AnimatePresence>

      <div className="notice notice-warn"><TriangleAlert className="icon" />
        <p>Guarde suas chaves em segurança. A chave completa só aparece uma vez, no momento em que é criada.</p></div>

      <Reveal className="table-wrap"><table className="table">
        <thead><tr><th scope="col">Nome</th><th scope="col">Chave</th><th scope="col">Site permitido</th><th scope="col">Último uso</th>
          <th scope="col" style={{ textAlign: 'right' }}>Ações</th></tr></thead>
        <tbody>
          <AnimatePresence initial={false}>
            {keys.map((k) => (
              <motion.tr key={k.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <td><strong>{k.nome}</strong></td>
                <td><code className="code">{k.prefixo}••••••••{k.fim}</code></td>
                <td>{k.dominio}</td><td className="card-text">{k.uso}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <Button variant="ghost" size="sm" icon aria-label={`Copiar o final da chave ${k.nome}`}
                    onClick={() => toast('Por segurança, a chave completa só pode ser copiada no momento da criação.')}><Copy className="icon icon-sm" /></Button>{' '}
                  <Button variant="danger" size="sm" onClick={() => {
                    if (!confirm('Revogar esta chave? Integrações que usam ela vão parar de funcionar.')) return;
                    setKeys((l) => l.filter((x) => x.id !== k.id)); toast('Chave revogada.', 'success');
                  }}>Revogar</Button>
                </td>
              </motion.tr>
            ))}
          </AnimatePresence>
        </tbody>
      </table>
        {!keys.length && <div className="empty">Nenhuma chave criada ainda.</div>}
      </Reveal>
    </div>
  );
}
