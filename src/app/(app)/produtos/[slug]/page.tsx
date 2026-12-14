import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink, FileText, Film, FlaskConical, Rocket, Sparkles, Video } from "lucide-react";
import { buttonClasses, DemoBadge } from "@/components/ui";
import { EmptyState } from "@/components/app/page-header";
import { FavoriteButton } from "@/components/catalog/favorite-button";
import { ProductImage } from "@/components/catalog/product-image";
import { VideoCard } from "@/components/catalog/video-card";
import { isCurrentUserAdmin, requireUser } from "@/lib/auth/dal";
import { getProductBySlug, getUserProductState } from "@/lib/data/catalog";
import { commissionPercent } from "@/lib/money";
import { SLUG_RE } from "@/lib/slug";
import { PRODUCT_TYPES } from "@/lib/validation/catalog";
import { formatBRL } from "@/lib/utils";
import { getProductTrackingLinks } from "@/lib/data/tracking";
import { listViralVideosForProduct } from "@/lib/data/viral";
import { ViralCard } from "@/components/viral/viral-card";
import { AffiliateLinkForm } from "./affiliate-link-form";
import { TrackingLinks } from "./tracking-links";

export const metadata: Metadata = { title: "Produto" };

const KIND_LABEL: Record<string, string> = { imagem: "Imagem", texto: "Texto", pdf: "PDF", outro: "Arquivo" };

export default async function ProductPage({ params }: PageProps<"/produtos/[slug]">) {
  const user = await requireUser();
  const { slug } = await params;
  if (!SLUG_RE.test(slug) || slug.length > 80) notFound();
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const [state, links, viral, isAdmin] = await Promise.all([
    getUserProductState(user.id, product.id),
    getProductTrackingLinks(user.id, product.id),
    listViralVideosForProduct(product.id),
    isCurrentUserAdmin(),
  ]);
  const pct = commissionPercent(product.price_cents, product.commission_cents);

  return (
    <>
      <Link href="/marketplace" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> Marketplace
      </Link>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="relative">
          <ProductImage src={product.image_url} alt={product.name} type={product.product_type} className="rounded-2xl" />
          {product.is_demo && <DemoBadge className="absolute left-3 top-3" />}
        </div>

        <div>
          <p className="text-sm text-muted">
            {product.category ? (
              <Link href={`/marketplace?categoria=${product.category.slug}`} className="hover:text-ink">
                {product.category.name}
              </Link>
            ) : (
              "Sem categoria"
            )}{" "}
            · {product.source_platform} · {PRODUCT_TYPES[product.product_type]}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{product.name}</h1>
          {product.is_demo && <p className="mt-2 text-sm text-amber-200">Produto demonstrativo: preço e comissão são ilustrativos.</p>}

          {product.price_cents == null || product.commission_cents == null ? (
            <div className="card mt-5 p-4">
              <p className="text-xs text-muted">Preço</p>
              {product.price_cents != null && <p className="mt-1 text-lg font-bold">{formatBRL(product.price_cents)}</p>}
              {product.affiliate_program_url ? (
                <a href={product.affiliate_program_url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
                  Ver no TikTok Shop <ExternalLink className="size-4" />
                </a>
              ) : (
                product.price_cents == null && <p className="mt-1 text-lg font-bold">{formatBRL(product.price_cents)}</p>
              )}
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="card p-4">
                <p className="text-xs text-muted">Preço</p>
                <p className="mt-1 text-lg font-bold">{formatBRL(product.price_cents)}</p>
              </div>
              <div className="card border-brand/30 bg-brand/5 p-4">
                <p className="text-xs text-muted">Comissão</p>
                <p className="mt-1 text-lg font-bold text-brand">{formatBRL(product.commission_cents)}</p>
              </div>
              <div className="card p-4">
                <p className="text-xs text-muted">Percentual</p>
                <p className="mt-1 text-lg font-bold">{pct.toLocaleString("pt-BR")}%</p>
              </div>
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <FavoriteButton productId={product.id} productName={product.name} initial={state.isFavorite} withLabel />
            {product.affiliate_program_url && (
              <a href={product.affiliate_program_url} target="_blank" rel="noopener noreferrer nofollow" className={buttonClasses("secondary", "md")}>
                <ExternalLink className="size-4" /> {product.source_platform === "TikTok Shop" ? "Abrir no TikTok Shop" : "Programa de afiliados"}
              </a>
            )}
            <Link href={`/studio?produto=${product.id}`} className={buttonClasses("outline", "md")}>
              <Sparkles className="size-4" /> Criar texto com IA
            </Link>
            <Link href={`/autopilot?produto=${product.id}`} className={buttonClasses("outline", "md")}>
              <Rocket className="size-4" /> Criar campanha
            </Link>
            <Link href={`/laboratorio?produto=${product.id}`} className={buttonClasses("outline", "md")}>
              <FlaskConical className="size-4" /> Testar criativos
            </Link>
            <Link href={`/video-ia?produto=${product.id}`} className={buttonClasses("outline", "md")}>
              <Film className="size-4" /> Gerar vídeo com IA
            </Link>
          </div>

          <section className="card mt-5 p-5" aria-labelledby="meu-link">
            <h2 id="meu-link" className="sr-only">
              Meu link de afiliado
            </h2>
            <AffiliateLinkForm productId={product.id} currentUrl={state.affiliateUrl} />
          </section>

          <section className="card mt-5 p-5" aria-labelledby="links-rastreaveis">
            <TrackingLinks productId={product.id} hasAffiliateLink={Boolean(state.affiliateUrl)} links={links} />
          </section>
        </div>
      </div>

      {product.description && (
        <section className="card mt-6 p-5" aria-labelledby="descricao">
          <h2 id="descricao" className="font-semibold">
            Sobre o produto
          </h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-soft">{product.description}</p>
        </section>
      )}

      <section className="mt-8" aria-labelledby="videos">
        <h2 id="videos" className="mb-3 text-lg font-semibold">
          Vídeos de divulgação <span className="text-muted">({product.videos.length})</span>
        </h2>
        {product.videos.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {product.videos.map((v) => (
              <VideoCard key={v.id} video={v} />
            ))}
          </div>
        ) : (
          <EmptyState icon={<Video className="size-6" />} title="Sem vídeos ainda" description="Quando a equipe adicionar vídeos deste produto, eles aparecem aqui." />
        )}
      </section>

      {viral.length > 0 && (
        <section className="mt-8" aria-labelledby="virais">
          <h2 id="virais" className="mb-3 text-lg font-semibold">
            Vídeos virais no TikTok <span className="text-muted">({viral.length})</span>
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {viral.map((v) => (
              <ViralCard key={v.id} video={v} showProductLink={false} isAdmin={isAdmin} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-8" aria-labelledby="materiais">
        <h2 id="materiais" className="mb-3 text-lg font-semibold">
          Materiais <span className="text-muted">({product.materials.length})</span>
        </h2>
        {product.materials.length ? (
          <ul className="card divide-y divide-line">
            {product.materials.map((m) => (
              <li key={m.id} className="flex items-center gap-3 p-4">
                <FileText className="size-5 shrink-0 text-brand" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{m.title}</p>
                  <p className="text-xs text-muted">{KIND_LABEL[m.kind] ?? m.kind}</p>
                </div>
                {m.file_url && (
                  <a href={m.file_url} target="_blank" rel="noopener noreferrer nofollow" className={buttonClasses("secondary", "sm")}>
                    {m.is_downloadable ? "Baixar" : "Abrir"}
                  </a>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<FileText className="size-6" />} title="Sem materiais ainda" description="Imagens, textos e PDFs de apoio aparecem aqui." />
        )}
      </section>
    </>
  );
}
