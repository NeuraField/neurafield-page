/** Textos dos três produtos em destaque, usados na NeuraHub e no NeuraPlace (o preço vem sempre do catálogo). Só o que já funciona. */
import { FileSpreadsheet, Megaphone, MessageCircle, type LucideIcon } from 'lucide-react';

/** `aviso`: o que ainda não funciona. Apague quando a Meta e o TikTok aprovarem os aplicativos da NF. */
export interface Vitrine { slug: string; artigo: 'o' | 'a'; sufixo: string; icon: LucideIcon; cor: string; titulo: string; texto: string; pontos: string[]; aviso?: string }

export const VITRINE: Vitrine[] = [
  { slug: 'neurabot', artigo: 'o', sufixo: 'Bot', icon: MessageCircle, cor: 'var(--cor-bot)', titulo: 'Atende seus clientes a qualquer hora',
    texto: 'Responde no seu site e no Telegram com as informações do seu negócio e avisa você quando o cliente pede uma pessoa.',
    pontos: ['No seu site, é só copiar e colar um trecho pronto (WordPress, Wix ou loja virtual)',
      'Quando não sabe a resposta, diz que vai confirmar com a equipe', 'Todas as conversas ficam salvas para você conferir'],
    aviso: 'Ainda não atende no WhatsApp. Depende da aprovação da Meta, dona do aplicativo.' },
  { slug: 'neurasheet', artigo: 'a', sufixo: 'Sheet', icon: FileSpreadsheet, cor: 'var(--cor-sheet)', titulo: 'Confere e arruma suas planilhas',
    texto: 'Envie sua planilha e receba a lista do que conferir, os dados arrumados e um relatório pronto em Excel.',
    pontos: ['Avisa de célula vazia, linha repetida e datas em formatos misturados', 'Você pede a mudança em português, sem fórmula',
      'A versão de antes fica guardada, para voltar atrás'] },
  { slug: 'neurawave', artigo: 'a', sufixo: 'Wave', icon: Megaphone, cor: 'var(--cor-wave)', titulo: 'Prepara os posts das suas redes',
    texto: 'Cria imagens e carrosséis com legenda e hashtags, no tom do seu negócio, para você revisar e publicar.',
    pontos: ['Artes com a cor da sua marca e, se quiser, uma foto sua', 'Você vê tudo e troca o que quiser antes de usar',
      'Imagens prontas para baixar e publicar pelo aplicativo'],
    aviso: 'Em breve: vídeos e publicação automática no Instagram e no TikTok, que depende da aprovação das redes.' },
];

export const vitrine = (slug: string) => VITRINE.find((v) => v.slug === slug);
