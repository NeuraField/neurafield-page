import { Accessibility as A11y, Link2, Music, PauseCircle, RotateCcw, Volume2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Reveal } from '../../components/ui/Reveal';
import { Switch } from '../../components/ui/Switch';
import { usePrefs } from '../../context/PrefsContext';
import { useToast } from '../../context/ToastContext';
import type { Preferences } from '../../lib/types';

const TAMANHOS: [Preferences['fontSize'], string, number][] = [[14, 'Pequena', 14], [15, 'Padrão', 16], [18, 'Grande', 18], [21, 'Muito grande', 21]];
const TEMAS: [Preferences['theme'], string, React.CSSProperties][] = [
  ['dark', 'Escuro', { background: '#111317', border: '1px solid #363d4a' }],
  ['light', 'Claro', { background: '#f6f7f9', border: '1px solid #cfd4dc' }],
  ['contrast', 'Alto contraste', { background: '#000', border: '2px solid #ffff00' }],
];
const CORES: [string, string][] = [['#7ab8e0', 'Azul NeuraField'], ['#9aa5e6', 'Lavanda'], ['#7cc4a8', 'Verde'], ['#e0b77a', 'Areia'], ['#e09bbd', 'Rosa']];
const FONTES: [Preferences['font'], string, string, string][] = [
  ['dm', 'Inter', 'Padrão da NeuraField', "'Inter'"],
  ['atkinson', 'Atkinson Hyperlegible', 'Leitura facilitada', "'Atkinson Hyperlegible'"],
  ['lexend', 'Lexend', 'Para dislexia', "'Lexend'"],
];
const SWITCHES: [keyof Preferences, string, string, typeof Volume2][] = [
  ['readAloud', 'Leitura em voz alta', 'Mostra o botão “Ouvir esta página” para pessoas com deficiência visual', Volume2],
  ['reduceMotion', 'Reduzir animações', 'Diminui movimentos e transições na tela', PauseCircle],
  ['underlineLinks', 'Destacar links', 'Sublinha todos os links para encontrá-los mais fácil', Link2],
  ['sounds', 'Sons da interface', 'Sons curtos só nas ações importantes: comprar, salvar, enviar, erros e avisos', Music],
];

export default function Acessibilidade() {
  const { prefs, setPrefs, reset } = usePrefs();
  const toast = useToast();

  return (
    <div className="content"><div className="two-col">
      <div className="col-main">
        <Reveal><h1 className="h1-settings">Acessibilidade e aparência</h1>
          <p className="card-text" style={{ fontSize: 15, marginTop: 6 }}>Deixe a NeuraField do jeito mais confortável para você.
            As mudanças são aplicadas na hora e ficam salvas — na sua conta, se você estiver logado.</p></Reveal>

        <Reveal className="panel"><h2>Tamanho da fonte</h2>
          <div className="chips" role="group" aria-label="Tamanho da fonte">
            {TAMANHOS.map(([v, l, px]) => (
              <button key={v} type="button" className="option" aria-pressed={prefs.fontSize === v} onClick={() => setPrefs({ fontSize: v })}
                style={{ fontSize: px, fontWeight: 600 }}>{l}</button>
            ))}
          </div></Reveal>

        <Reveal className="panel"><h2>Tema do site</h2>
          <div className="option-grid" role="group" aria-label="Tema">
            {TEMAS.map(([v, l, st]) => (
              <button key={v} type="button" className="option" aria-pressed={prefs.theme === v} onClick={() => setPrefs({ theme: v })}>
                <span style={{ display: 'block', width: '100%', height: 56, borderRadius: 10, ...st }} />{l}</button>
            ))}
          </div></Reveal>

        <Reveal className="panel"><div><h2>Cor de destaque</h2><p className="card-text">Usada em botões, links e itens selecionados.</p></div>
          <div className="chips" role="group" aria-label="Cor de destaque" style={{ gap: 14 }}>
            {CORES.map(([c, l]) => (
              <button key={c} type="button" className="swatch" aria-label={l} aria-pressed={prefs.accent === c} title={l}
                onClick={() => setPrefs({ accent: c })} style={{ background: c, ['--sw' as string]: c }} />
            ))}
          </div>
          {prefs.theme === 'contrast' && <p className="field-hint">No alto contraste a cor de destaque é sempre amarela.</p>}
        </Reveal>

        <Reveal className="panel"><h2>Estilo da fonte</h2>
          <div className="option-grid" role="group" aria-label="Estilo da fonte">
            {FONTES.map(([v, nome, desc, fam]) => (
              <button key={v} type="button" className="option" aria-pressed={prefs.font === v} onClick={() => setPrefs({ font: v })}>
                <span style={{ fontFamily: fam, fontSize: 28, fontWeight: 600 }}>Aa</span><strong>{nome}</strong><span className="card-text">{desc}</span></button>
            ))}
          </div></Reveal>

        <Reveal className="panel" style={{ gap: 0, paddingTop: 10, paddingBottom: 10 }}>
          {SWITCHES.map(([k, t, d, Icon]) => (
            <div key={k} className="setting-row">
              <span className="icon-tile" style={{ width: 42, height: 42 }}><Icon className="icon" /></span>
              <div className="txt"><strong>{t}</strong><span>{d}</span></div>
              <Switch label={t} checked={Boolean(prefs[k])} onChange={(v) => setPrefs({ [k]: v } as Partial<Preferences>)} />
            </div>
          ))}
        </Reveal>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="ghost" onClick={() => { reset(); toast('Preferências restauradas.', 'success'); }}><RotateCcw className="icon" />Restaurar padrão</Button>
        </div>
      </div>

      <aside className="col-side" aria-label="Prévia">
        <div className="preview-box">
          <span className="eyebrow" style={{ color: 'var(--text-muted)' }}>Prévia</span>
          <div className="row" style={{ gap: 10 }}><span className="icon-tile" style={{ width: 36, height: 36 }}><A11y className="icon" /></span>
            <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem' }}>NeuraField</strong></div>
          <p className="card-text" style={{ fontSize: '1rem' }}>Este é um exemplo de como os textos e botões vão aparecer com as suas preferências.</p>
          <div className="row" style={{ gap: 10 }}><span className="btn btn-primary">Botão principal</span><span className="btn btn-ghost">Secundário</span></div>
        </div>
      </aside>
    </div></div>
  );
}
