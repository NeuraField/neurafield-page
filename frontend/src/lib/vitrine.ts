/** Textos dos três produtos em destaque, usados na NeuraHub e no NeuraPlace (o preço vem sempre do catálogo). */
import { FileSpreadsheet, Megaphone, MessageCircle, type LucideIcon } from 'lucide-react';

export interface Vitrine { slug: string; sufixo: string; icon: LucideIcon; titulo: string; texto: string }

export const VITRINE: Vitrine[] = [
  { slug: 'neurabot', sufixo: 'Bot', icon: MessageCircle, titulo: 'Atende seus clientes a qualquer hora',
    texto: 'Responde no WhatsApp e no Telegram com as informações do seu negócio e chama você quando o cliente pede uma pessoa.' },
  { slug: 'neurasheet', sufixo: 'Sheet', icon: FileSpreadsheet, titulo: 'Planilhas organizadas sem esforço',
    texto: 'Envie sua planilha e receba os erros apontados, os dados arrumados e um relatório pronto em Excel.' },
  { slug: 'neurawave', sufixo: 'Wave', icon: Megaphone, titulo: 'Suas redes sociais sempre em dia',
    texto: 'Escreve legenda, hashtags e roteiro, agenda os posts no Instagram e no TikTok e aprende com o que deu certo.' },
];

export const vitrine = (slug: string) => VITRINE.find((v) => v.slug === slug);
