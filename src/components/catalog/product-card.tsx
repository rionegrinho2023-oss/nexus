import Link from "next/link";
import { DemoBadge } from "@/components/ui";
import type { ProductCard as Product } from "@/lib/data/catalog";
import { commissionPercent } from "@/lib/money";
import { formatBRL } from "@/lib/utils";
import { FavoriteButton } from "./favorite-button";
import { ProductImage } from "./product-image";

export function ProductCard({ product, isFavorite }: { product: Product; isFavorite: boolean }) {
  const pct = commissionPercent(product.price_cents, product.commission_cents);
  return (
    <article className="card group relative flex flex-col p-3 transition-colors hover:border-brand/40">
      <div className="relative">
        <ProductImage src={product.image_url} alt={product.name} type={product.product_type} />
        <div className="absolute right-2 top-2 z-10">
          <FavoriteButton productId={product.id} productName={product.name} initial={isFavorite} />
        </div>
        {product.is_demo && <DemoBadge className="absolute left-2 top-2" />}
      </div>
      <div className="flex flex-1 flex-col px-1 pb-1 pt-3">
        <p className="text-xs text-muted">
          {product.category?.name ?? "Sem categoria"} · {product.source_platform}
        </p>
        <h3 className="mt-1 line-clamp-2 font-semibold leading-snug">
          <Link href={`/produtos/${product.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
            {product.name}
          </Link>
        </h3>
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div>
            <p className="text-xs text-muted">Preço</p>
            <p className="font-semibold">{product.price_cents == null ? "Ver no TikTok Shop" : formatBRL(product.price_cents)}</p>
          </div>
          {product.commission_cents != null && (
            <div className="text-right">
              <p className="text-xs text-muted">Comissão</p>
              <p className="font-bold text-brand">
                {formatBRL(product.commission_cents)} <span className="text-xs font-medium text-brand-300">({pct.toLocaleString("pt-BR")}%)</span>
              </p>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
