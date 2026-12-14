/** Opções do Studio IA e do Autopilot. Usadas nos formulários e validadas no servidor. */

export const AI_DAILY_LIMIT = 30;

export const STUDIO_KINDS = {
  legenda: { label: "Legenda para post", hint: "Instagram, TikTok ou Facebook" },
  roteiro: { label: "Roteiro de vídeo curto", hint: "Reels, TikTok ou Shorts, até 60 s" },
  anuncio: { label: "Anúncio", hint: "Título curto e texto para anúncio pago" },
  whatsapp: { label: "Mensagem para WhatsApp", hint: "Para grupos, listas ou status" },
} as const;
export type StudioKind = keyof typeof STUDIO_KINDS;

export const TONES = {
  descontraido: "Descontraído",
  profissional: "Profissional",
  urgente: "Urgência (oferta)",
  emocional: "Emocional",
  educativo: "Educativo",
} as const;
export type Tone = keyof typeof TONES;

export const CHANNELS = ["Instagram", "TikTok", "YouTube Shorts", "Facebook", "WhatsApp", "Telegram", "Pinterest"] as const;

export const GOALS = {
  vendas: "Vender",
  engajamento: "Engajamento",
  lista: "Montar lista de contatos",
  lancamento: "Lançamento / novidade",
} as const;
export type Goal = keyof typeof GOALS;

export const DURATIONS = [3, 7, 14] as const;

export const CAMPAIGN_STATUS = { draft: "Rascunho", active: "Em andamento", archived: "Arquivada" } as const;
