/** Textos dos três produtos em destaque, usados na NeuraHub e no NeuraPlace (o preço vem sempre do catálogo). */
import { FileSpreadsheet, Megaphone, MessageCircle, type LucideIcon } from 'lucide-react';

/** `aviso`: o que ainda depende da aprovação das redes. Apague quando a Meta e o TikTok liberarem os aplicativos da NF. */
export interface Vitrine { slug: string; sufixo: string; icon: LucideIcon; titulo: string; texto: string; aviso?: string }

export const VITRINE: Vitrine[] = [
  { slug: 'neurabot', sufixo: 'Bot', icon: MessageCircle, titulo: 'Atende seus clientes a qualquer hora',
    texto: 'Responde no seu site e no Telegram com as informações do seu negócio e marca a conversa quando o cliente pede uma pessoa.',
    aviso: 'WhatsApp: esperando a liberação da Meta.' },
  { slug: 'neurasheet', sufixo: 'Sheet', icon: FileSpreadsheet, titulo: 'Planilhas organizadas sem esforço',
    texto: 'Envie sua planilha e receba os erros apontados, os dados arrumados e um relatório pronto em Excel.' },
  { slug: 'neurawave', sufixo: 'Wave', icon: Megaphone, titulo: 'Suas redes sociais sempre em dia',
    texto: 'Cria imagens e carrosséis com legenda e hashtags, no tom do seu negócio, para você revisar e publicar.',
    aviso: 'Publicação automática no Instagram e no TikTok: esperando a liberação das redes.' },
];

export const vitrine = (slug: string) => VITRINE.find((v) => v.slug === slug);
