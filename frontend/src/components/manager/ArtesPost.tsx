/** NeuraWave: as artes de um post (1 imagem ou as várias do carrossel). Dá para trocar texto, cor e foto antes de baixar. */
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, ImagePlus, Trash2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { useToast } from '../../context/ToastContext';
import { ALTURA, LARGURA, desenhar, entregar, gerarArquivos } from '../../lib/arte';
import type { SlidePost } from '../../lib/neuraflow';

export function ArtesPost({ id, slides, titulo, negocio, cor, onCor, onSlides }: {
  id: string; slides: SlidePost[]; titulo: string; negocio: string; cor: string;
  onCor: (cor: string) => void; onSlides: (s: SlidePost[]) => void;
}) {
  const toast = useToast();
  const canvas = useRef<HTMLCanvasElement>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const [atual, setAtual] = useState(0);
  const [fotos, setFotos] = useState<Record<number, ImageBitmap>>({});
  const [baixando, setBaixando] = useState(false);
  const total = slides.length;
  const slide = slides[atual];
  const foto = fotos[atual];

  useEffect(() => {
    if (canvas.current) void desenhar(canvas.current, { slide, indice: atual, total, cor, negocio, foto });
  }, [slide, atual, total, cor, negocio, foto]);

  const mudar = (m: Partial<SlidePost>) => onSlides(slides.map((s, i) => (i === atual ? { ...s, ...m } : s)));

  const escolherFoto = async (f: File) => {
    try { const img = await createImageBitmap(f); setFotos((l) => ({ ...l, [atual]: img })); }
    catch { toast('Não foi possível abrir essa foto. Tente uma JPG ou PNG.', 'error'); }
  };

  const baixar = async () => {
    const falta = slides.findIndex((s) => /\[[^[\]\n]{2,60}\]/.test(`${s.titulo} ${s.texto}`));
    if (falta >= 0) {
      setAtual(falta);
      toast('Falta preencher o que está entre [colchetes] nesta arte.', 'error');
      return;
    }
    setBaixando(true);
    try {
      const nome = titulo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'post';
      const fim = await entregar(await gerarArquivos(slides.map((s, i) => ({ slide: s, indice: i, total, cor, negocio, foto: fotos[i] })), nome));
      if (fim === 'baixou') toast(total > 1 ? `${total} imagens baixadas, na ordem do carrossel.` : 'Imagem baixada.', 'success');
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBaixando(false); }
  };

  return (
    <div className="arte">
      <div className="arte-quadro">
        <canvas ref={canvas} width={LARGURA} height={ALTURA} role="img" aria-label={`Arte ${atual + 1} de ${total}: ${slide.titulo}. ${slide.texto}`} />
        {total > 1 && (
          <>
            <button type="button" className="arte-seta" aria-label="Arte anterior" disabled={!atual} onClick={() => setAtual(atual - 1)}><ChevronLeft className="icon" /></button>
            <button type="button" className="arte-seta arte-seta-fim" aria-label="Próxima arte" disabled={atual === total - 1} onClick={() => setAtual(atual + 1)}><ChevronRight className="icon" /></button>
          </>
        )}
      </div>
      <div className="field"><label htmlFor={`${id}-t`}>{total > 1 ? `Título da arte ${atual + 1} de ${total}` : 'Título da arte'}</label>
        <input id={`${id}-t`} className="input" maxLength={120} value={slide.titulo} onChange={(e) => mudar({ titulo: e.target.value })} /></div>
      <div className="field"><label htmlFor={`${id}-x`}>Texto de apoio</label>
        <textarea id={`${id}-x`} className="textarea" rows={2} maxLength={300} value={slide.texto} onChange={(e) => mudar({ texto: e.target.value })} /></div>
      <div className="arte-acoes">
        <label className="arte-cor">Cor da marca<input type="color" value={cor} onChange={(e) => onCor(e.target.value)} /></label>
        <input ref={arquivo} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Escolher foto de fundo"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void escolherFoto(f); }} />
        {foto
          ? <Button variant="ghost" size="sm" onClick={() => setFotos(({ [atual]: _fora, ...resto }) => resto)}><Trash2 className="icon" />Tirar foto do fundo</Button>
          : <Button variant="ghost" size="sm" onClick={() => arquivo.current?.click()}><ImagePlus className="icon" />Pôr foto no fundo</Button>}
        <Button size="sm" variant="outline" loading={baixando} onClick={() => void baixar()}><Download className="icon" />{total > 1 ? `Baixar as ${total} imagens` : 'Baixar imagem'}</Button>
      </div>
    </div>
  );
}
