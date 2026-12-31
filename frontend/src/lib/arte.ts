/**
 * NeuraWave: desenha as artes do post (imagem ou carrossel) no navegador, em 1080 x 1350 (4:5).
 * Não usa IA de imagem: a Neura escreve o texto de cada arte e aqui ele vira figura, com a cor da marca
 * e, se a pessoa quiser, uma foto dela no fundo.
 */
import type { SlidePost } from './neuraflow';

export const LARGURA = 1080;
export const ALTURA = 1350;
const MARGEM = 96;
const FONTE = 'Archivo, system-ui, sans-serif';

export interface Arte { slide: SlidePost; indice: number; total: number; cor: string; negocio: string; foto?: ImageBitmap | null }

/** Preto ou branco, o que dá mais leitura em cima da cor (contraste WCAG). */
export function tintaPara(cor: string): '#000000' | '#ffffff' {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(cor.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000000' : '#ffffff';
}

/** Quebra o texto em linhas que cabem na largura. */
export function quebrar(texto: string, cabe: (linha: string) => boolean): string[] {
  const linhas: string[] = [];
  let linha = '';
  for (const palavra of texto.trim().split(/\s+/)) {
    const junto = linha ? `${linha} ${palavra}` : palavra;
    if (linha && !cabe(junto)) { linhas.push(linha); linha = palavra; } else linha = junto;
  }
  return linha ? [...linhas, linha] : linhas;
}

/** O maior tamanho de letra em que o texto cabe na largura e na altura. */
function encaixar(ctx: CanvasRenderingContext2D, texto: string, peso: number, maior: number, menor: number, altura: number, entrelinha: number) {
  const largura = LARGURA - MARGEM * 2;
  const cabe = (l: string) => ctx.measureText(l).width <= largura;
  for (let t = maior; ; t -= 4) {
    ctx.font = `${peso} ${t}px ${FONTE}`;
    const linhas = quebrar(texto, cabe);
    if (t <= menor || (linhas.every(cabe) && linhas.length * t * entrelinha <= altura)) return { linhas, passo: t * entrelinha, fonte: ctx.font };
  }
}

export async function desenhar(canvas: HTMLCanvasElement, { slide, indice, total, cor, negocio, foto }: Arte) {
  await Promise.all([700, 500, 600].map((p) => document.fonts.load(`${p} 40px Archivo`))).catch(() => {});
  canvas.width = LARGURA; canvas.height = ALTURA;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Seu navegador não conseguiu desenhar a arte.');

  // Capa e última arte na cor da marca; as do meio em papel branco, para o carrossel respirar
  const cheia = indice === 0 || indice === total - 1;
  const fundo = cheia ? cor : '#ffffff';
  const tinta = foto ? '#ffffff' : tintaPara(fundo);
  ctx.fillStyle = fundo; ctx.fillRect(0, 0, LARGURA, ALTURA);
  if (foto) {
    const escala = Math.max(LARGURA / foto.width, ALTURA / foto.height);
    const [w, h] = [foto.width * escala, foto.height * escala];
    ctx.drawImage(foto, (LARGURA - w) / 2, (ALTURA - h) / 2, w, h);
    const sombra = ctx.createLinearGradient(0, 0, 0, ALTURA);
    sombra.addColorStop(0, 'rgba(0,0,0,.35)'); sombra.addColorStop(0.35, 'rgba(0,0,0,.4)'); sombra.addColorStop(1, 'rgba(0,0,0,.85)');
    ctx.fillStyle = sombra; ctx.fillRect(0, 0, LARGURA, ALTURA);
  } else if (!cheia) {
    ctx.fillStyle = cor; ctx.fillRect(0, 0, 28, ALTURA);
  }

  // Texto ancorado embaixo, como numa placa: título grande e o apoio logo depois
  ctx.textBaseline = 'alphabetic';
  const apoio = slide.texto.trim() ? encaixar(ctx, slide.texto, 500, 48, 30, 330, 1.38) : null;
  const titulo = encaixar(ctx, slide.titulo, 700, 132, 48, apoio ? 560 : 860, 1.06);
  let y = ALTURA - 210 - (apoio ? apoio.linhas.length * apoio.passo + 36 : 0) - (titulo.linhas.length - 1) * titulo.passo;
  ctx.fillStyle = tinta; ctx.font = titulo.fonte;
  for (const l of titulo.linhas) { ctx.fillText(l, MARGEM, y); y += titulo.passo; }
  if (apoio) {
    y += 36 - titulo.passo + apoio.passo;
    ctx.font = apoio.fonte;
    for (const l of apoio.linhas) { ctx.fillText(l, MARGEM, y); y += apoio.passo; }
  }

  // Rodapé: nome do negócio e em que arte a pessoa está
  ctx.font = `600 32px ${FONTE}`;
  const espaco = total > 1 ? total * 26 + 40 : 0;
  let nome = negocio;
  while (nome.length > 1 && ctx.measureText(nome).width > LARGURA - MARGEM * 2 - espaco) nome = `${nome.slice(0, -2).trimEnd()}…`;
  ctx.fillText(nome, MARGEM, ALTURA - 88);
  if (total > 1) {
    for (let i = 0; i < total; i++) {
      ctx.globalAlpha = i === indice ? 1 : 0.35;
      ctx.beginPath(); ctx.arc(LARGURA - MARGEM - 8 - (total - 1 - i) * 26, ALTURA - 99, 8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

/** Artes prontas em JPG, na ordem de publicar. */
export async function gerarArquivos(artes: Arte[], nome: string): Promise<File[]> {
  const arquivos: File[] = [];
  for (const a of artes) {
    const canvas = document.createElement('canvas');
    await desenhar(canvas, a);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.92));
    if (!blob) throw new Error('Não foi possível gerar a arte. Tente de novo.');
    arquivos.push(new File([blob], artes.length > 1 ? `${nome}-${a.indice + 1}.jpg` : `${nome}.jpg`, { type: 'image/jpeg' }));
  }
  return arquivos;
}

/** No celular abre o "compartilhar" (salva na galeria ou manda para o app); no computador baixa os arquivos. */
export async function entregar(arquivos: File[]): Promise<'baixou' | 'compartilhou' | 'desistiu'> {
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: arquivos })) {
    try { await navigator.share({ files: arquivos }); return 'compartilhou'; }
    catch (e) { if ((e as Error).name === 'AbortError') return 'desistiu'; }   // outro erro: baixa do jeito comum
  }
  for (const f of arquivos) {
    const url = URL.createObjectURL(f);
    const a = document.createElement('a');
    a.href = url; a.download = f.name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    await new Promise((ok) => setTimeout(ok, 250));   // vários seguidos: o navegador perde alguns sem a pausa
  }
  return 'baixou';
}
