import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { getViralVideoForAdmin } from "@/lib/data/viral";
import { isUuid } from "@/lib/utils";
import { getViralMetricsProvider } from "@/lib/viral/metrics-provider";
import { tiktokVideoUrl } from "@/lib/viral/tiktok";
import { ViralMetricsForm } from "./metrics-form";

export const metadata: Metadata = { title: "Editar vídeo · Vitrine viral · Admin", robots: { index: false, follow: false } };

function centsToInput(value: number | string | null) {
  if (value === null || value === "") return "";
  return (Number(value) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
}

export default async function AdminViralEditPage({ params }: PageProps<"/admin/vitrine/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const video = await getViralVideoForAdmin(id);
  if (!video) notFound();
  const provider = getViralMetricsProvider();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

  return (
    <>
      <Link href="/admin/vitrine" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> Vitrine viral
      </Link>
      <PageHeader title={video.title} description={`@${video.author_handle}`} />
      <p className="mb-4 flex flex-wrap gap-4 text-sm">
        <a href={tiktokVideoUrl(video.author_handle, video.tiktok_video_id)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-muted hover:text-brand">
          Abrir no TikTok <ExternalLink className="size-3.5" />
        </a>
        <Link href={`/vitrine/${video.id}`} className="text-muted hover:text-brand">
          Ver como o afiliado vê
        </Link>
      </p>
      <p className="mb-6 rounded-xl border border-line bg-white/5 px-4 py-3 text-sm text-ink-soft">
        {provider
          ? `Provedor de dados ligado: ${provider.label}.`
          : "Nenhum provedor de dados ligado. Os números são preenchidos à mão. Para buscar sozinho (Kalodata, FastMoss), é preciso uma conta paga com API e configurar VIRAL_METRICS_PROVIDER no servidor."}
      </p>
      <ViralMetricsForm
        today={today}
        defaults={{
          id: video.id,
          revenue: centsToInput(video.revenue_cents),
          sales: video.sales_count?.toString() ?? "",
          views: video.views_count?.toString() ?? "",
          likes: video.likes_count?.toString() ?? "",
          source: video.metrics_source ?? "",
          collectedOn: video.metrics_collected_on ?? "",
          transcript: video.transcript ?? "",
          madeWithAi: Boolean(video.made_with_ai),
        }}
      />
    </>
  );
}
