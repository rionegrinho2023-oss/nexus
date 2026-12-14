import "server-only";
import { env } from "@/lib/env.server";
import type { ViralMetrics } from "./metrics";

/**
 * Camada para ligar, no futuro, um serviço pago de dados do TikTok Shop (ex.: Kalodata, FastMoss).
 *
 * Ainda NÃO existe nenhum provedor ligado: getViralMetricsProvider() devolve null e o NEXUS usa só
 * as métricas que o admin cadastrou (com fonte e data). Para ligar um serviço:
 *  1. Crie um arquivo que implemente ViralMetricsProvider usando a API oficial do serviço
 *     (a chave fica em variável de ambiente do servidor, nunca no navegador).
 *  2. Registre-o em PROVIDERS e defina VIRAL_METRICS_PROVIDER com o id dele.
 *  3. O retorno precisa trazer a fonte (nome do serviço) e a data da coleta. Nunca estimar número.
 */
export interface ViralMetricsProvider {
  /** Identificador usado em VIRAL_METRICS_PROVIDER, ex.: "kalodata". */
  readonly id: string;
  /** Nome mostrado como fonte, ex.: "Kalodata". */
  readonly label: string;
  /** Busca as métricas de um vídeo do TikTok pelo número do vídeo. Null se o serviço não tiver o vídeo. */
  fetchVideoMetrics(input: { tiktokVideoId: string; authorHandle: string }): Promise<ViralMetrics | null>;
}

/** Provedores disponíveis. Vazio de propósito: nenhum serviço pago foi contratado ainda. */
const PROVIDERS: Record<string, () => ViralMetricsProvider> = {};

export function availableMetricsProviders() {
  return Object.keys(PROVIDERS);
}

export function getViralMetricsProvider(): ViralMetricsProvider | null {
  const id = env.VIRAL_METRICS_PROVIDER;
  if (!id) return null;
  const factory = PROVIDERS[id];
  if (!factory) {
    console.error("[vitrine] VIRAL_METRICS_PROVIDER sem implementação:", id);
    return null;
  }
  return factory();
}
