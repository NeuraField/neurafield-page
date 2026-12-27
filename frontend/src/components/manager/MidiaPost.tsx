/**
 * NeuraWave: escolher a imagem/vídeo do post e ver a prévia antes de agendar.
 *
 * O arquivo vai direto do navegador para o armazenamento da NF (link assinado pela neura-api):
 * imagem é convertida para JPEG (o Instagram só aceita JPEG) e vídeo vai como está (MP4/MOV).
 * Sem o armazenamento ligado, o Instagram ainda aceita colar um link público.
 */
import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Link2, Trash2, Upload } from 'lucide-react';
import { Button } from '../ui/Button';
import { api } from '../../lib/api';
import type { Rede, StatusEnvioMidia } from '../../lib/neuraflow';

export interface Midia { url: string; tipo: 'imagem' | 'video'; previa: string }

const NOME: Record<Rede, string> = { instagram: 'Instagram', tiktok: 'TikTok' };
const VIDEOS = ['video/mp4', 'video/quicktime'];

/** Reduz para no máximo 1440 px no lado maior e converte para JPEG. */
async function paraJpeg(arquivo: File): Promise<Blob> {
  const img = await createImageBitmap(arquivo).catch(() => { throw new Error('Não foi possível abrir essa imagem.'); });
  const escala = Math.min(1, 1440 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * escala); canvas.height = Math.round(img.height * escala);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Seu navegador não conseguiu preparar a imagem.');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return new Promise((ok, falha) => canvas.toBlob((b) => (b ? ok(b) : falha(new Error('Falha ao converter a imagem.'))), 'image/jpeg', 0.9));
}

/** Duração do vídeo em segundos (0 se o navegador não conseguir ler). */
function duracao(arquivo: File): Promise<number> {
  return new Promise((ok) => {
    const v = document.createElement('video');
    const url = URL.createObjectURL(arquivo);
    v.preload = 'metadata';
    v.onloadedmetadata = () => { ok(Number.isFinite(v.duration) ? v.duration : 0); URL.revokeObjectURL(url); };
    v.onerror = () => { ok(0); URL.revokeObjectURL(url); };
    v.src = url;
  });
}

/** PUT direto no armazenamento, com progresso (fetch não informa progresso de envio). */
function enviar(url: string, cabecalhos: Record<string, string>, corpo: Blob, progresso: (p: number) => void) {
  return new Promise<void>((ok, falha) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    Object.entries(cabecalhos).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => e.lengthComputable && progresso(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status < 300 ? ok() : falha(new Error(`O envio falhou (${xhr.status}). Tente de novo.`)));
    xhr.onerror = () => falha(new Error('O envio falhou. Confira sua internet e tente de novo.'));
    xhr.send(corpo);
  });
}

export function EscolherMidia({ rede, midia, onMidia, maxSegundos }: {
  rede: Rede; midia: Midia | null; onMidia: (m: Midia | null) => void;
  /** TikTok: duração máxima que a conta aceita (vem da consulta do criador). */
  maxSegundos?: number;
}) {
  const [status, setStatus] = useState<StatusEnvioMidia | null>(null);
  const [progresso, setProgresso] = useState<number | null>(null);
  const [erro, setErro] = useState('');
  const [usarLink, setUsarLink] = useState(false);
  const [link, setLink] = useState('');
  const [tipoLink, setTipoLink] = useState<'imagem' | 'video'>('imagem');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.neuraflow.wave.statusMidia().then(setStatus)
      .catch(() => setStatus({ disponivel: false, max_mb: { imagem: 8, video: 300 }, tipos: [] }));
  }, []);
  // TikTok só publica vídeo: uma imagem escolhida antes deixa de valer
  useEffect(() => { if (rede === 'tiktok' && midia?.tipo === 'imagem') onMidia(null); }, [rede, midia, onMidia]);

  const escolher = async (arquivo: File) => {
    setErro('');
    const video = VIDEOS.includes(arquivo.type);
    if (!video && !arquivo.type.startsWith('image/')) { setErro('Escolha uma imagem ou um vídeo MP4/MOV.'); return; }
    if (rede === 'tiktok' && !video) { setErro('No TikTok, escolha um vídeo (MP4 ou MOV).'); return; }
    try {
      if (video && maxSegundos) {
        const s = await duracao(arquivo);
        if (s > maxSegundos) {
          throw new Error(`Sua conta do TikTok aceita vídeos de até ${maxSegundos >= 120 ? `${Math.floor(maxSegundos / 60)} min` : `${maxSegundos} s`}. Esse tem ${Math.round(s)} s.`);
        }
      }
      setProgresso(0);
      const corpo = video ? arquivo : await paraJpeg(arquivo);
      const tipo = video ? arquivo.type : 'image/jpeg';
      const max = (video ? status?.max_mb.video : status?.max_mb.imagem) ?? 0;
      if (max && corpo.size > max * 1024 * 1024) throw new Error(`${video ? 'O vídeo' : 'A imagem'} pode ter até ${max} MB.`);
      const e = await api.neuraflow.wave.pedirEnvio(tipo, corpo.size);
      await enviar(e.url_envio, e.cabecalhos, corpo, setProgresso);
      onMidia({ url: e.url_publica, tipo: e.tipo_midia, previa: URL.createObjectURL(corpo) });
    } catch (err) { setErro((err as Error).message); } finally { setProgresso(null); }
  };

  if (!status) return <div className="skeleton" style={{ height: 96 }} />;

  if (midia) {
    return (
      <div className="field"><span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-2)' }}>Mídia do post</span>
        <div className="row" style={{ gap: 10 }}>
          <span className="tag tag-green tag-dot">{midia.tipo === 'video' ? 'Vídeo pronto' : 'Imagem pronta'}</span>
          <Button variant="ghost" size="sm" onClick={() => onMidia(null)}><Trash2 className="icon icon-sm" />Trocar</Button>
        </div>
        <span className="field-hint">Confira na prévia ao lado como o post vai ficar.</span>
      </div>
    );
  }

  const podeLink = rede === 'instagram';
  if (!status.disponivel && !podeLink) {
    return <div className="notice notice-warn"><p>O envio de vídeos para o TikTok está sendo liberado e chega em breve.</p></div>;
  }

  if (!status.disponivel || usarLink) {
    return (
      <div className="field"><label htmlFor="nw-midia">Link da imagem ou do vídeo</label>
        <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
          <input id="nw-midia" className="input" type="url" pattern="https://.*" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." />
          <select className="input" aria-label="Tipo" style={{ maxWidth: 150 }} value={tipoLink} onChange={(e) => setTipoLink(e.target.value as 'imagem' | 'video')}>
            <option value="imagem">Imagem</option><option value="video">Vídeo (Reels)</option></select>
          <Button variant="ghost" disabled={!/^https:\/\/\S+$/.test(link)} onClick={() => onMidia({ url: link, tipo: tipoLink, previa: link })}>Usar</Button>
        </div>
        <span className="field-hint">Um link público (https) direto para o arquivo (imagem JPG, ou vídeo MP4/MOV).</span>
        {status.disponivel && <button type="button" className="link" style={{ fontSize: 13, alignSelf: "flex-start", display: "inline-flex", gap: 4, alignItems: "center" }} onClick={() => setUsarLink(false)}>Enviar um arquivo do computador ou celular</button>}
      </div>
    );
  }

  return (
    <div className="field"><span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-2)' }}>Imagem ou vídeo</span>
      <input ref={input} type="file" className="sr-only" aria-label="Escolher arquivo"
        accept={rede === 'tiktok' ? VIDEOS.join(',') : `image/*,${VIDEOS.join(',')}`}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void escolher(f); }} />
      <button type="button" className="panel" disabled={progresso !== null} onClick={() => input.current?.click()}
        style={{ width: '100%', borderStyle: 'dashed', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 24, cursor: 'pointer' }}>
        {progresso === null
          ? <><ImagePlus className="icon" /><strong>Escolher arquivo</strong>
            <span className="card-text" style={{ fontSize: 13 }}>
              {rede === 'tiktok' ? `Vídeo MP4 ou MOV, até ${status.max_mb.video} MB` : `Imagem (até ${status.max_mb.imagem} MB) ou vídeo MP4/MOV (até ${status.max_mb.video} MB)`}
            </span></>
          : <><Upload className="icon" /><strong>Enviando… {progresso}%</strong>
            <div style={{ width: '100%', height: 6, borderRadius: 3, background: 'var(--border)' }}>
              <div style={{ width: `${progresso}%`, height: '100%', borderRadius: 3, background: 'var(--accent)', transition: 'width .2s' }} /></div></>}
      </button>
      {erro && <span className="field-hint" style={{ color: 'var(--danger)' }}>{erro}</span>}
      {podeLink && <button type="button" className="link" style={{ fontSize: 13, alignSelf: "flex-start", display: "inline-flex", gap: 4, alignItems: "center" }} onClick={() => setUsarLink(true)}><Link2 className="icon icon-sm" />Prefiro colar um link</button>}
    </div>
  );
}

/** Como o post vai aparecer: conta, mídia e legenda. Nada é publicado sem passar por aqui. */
export function PreviaPost({ rede, conta, midia, legenda, hashtags }: {
  rede: Rede; conta: string | null; midia: Midia | null; legenda: string; hashtags: string;
}) {
  const tags = hashtags.split(/[\s,]+/).filter(Boolean).map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ');
  return (
    <div className="panel">
      <h2>Prévia</h2>
      <div style={{ border: '1px solid var(--border)', borderRadius: 14, overflow: 'hidden', maxWidth: 340, margin: '0 auto' }}>
        <div className="row" style={{ gap: 8, padding: '10px 12px' }}>
          <span className="avatar" style={{ width: 28, height: 28, fontSize: 12 }}>{(conta || '?').slice(0, 1).toUpperCase()}</span>
          <strong style={{ fontSize: 14 }}>{conta ? `@${conta}` : `Conecte o ${NOME[rede]}`}</strong>
          <span className="card-text" style={{ marginLeft: 'auto', fontSize: 12 }}>{NOME[rede]}</span>
        </div>
        <div style={{ background: '#000', aspectRatio: rede === 'tiktok' ? '9 / 16' : '4 / 5', display: 'grid', placeItems: 'center' }}>
          {!midia && <span className="card-text" style={{ color: '#aaa', fontSize: 13 }}>A imagem ou o vídeo aparece aqui</span>}
          {midia?.tipo === 'imagem' && <img src={midia.previa} alt="Prévia da imagem do post" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />}
          {midia?.tipo === 'video' && <video src={midia.previa} controls playsInline style={{ width: '100%', height: '100%', objectFit: 'contain' }} />}
        </div>
        <p style={{ padding: '10px 12px', fontSize: 14, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {conta && <strong>{conta} </strong>}{legenda || <span className="card-text">A legenda aparece aqui.</span>}
          {tags && <span style={{ color: 'var(--accent-text)' }}>{'\n'}{tags}</span>}
        </p>
      </div>
    </div>
  );
}
