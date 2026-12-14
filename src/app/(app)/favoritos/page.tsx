import type { Metadata } from "next";
import { Heart } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { Alert } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { ProductCard } from "@/components/catalog/product-card";
import { requireUser } from "@/lib/auth/dal";
import { listFavoriteProducts } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Favoritos" };

export default async function FavoritesPage() {
  const user = await requireUser();
  const { products, failed } = await listFavoriteProducts(user.id);
  return (
    <>
      <PageHeader title="Favoritos" description="Produtos que você salvou para divulgar." />
      {failed && <Alert>Não foi possível carregar seus favoritos.</Alert>}
      {products.length ? (
        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} isFavorite />
          ))}
        </div>
      ) : (
        !failed && (
          <EmptyState
            icon={<Heart className="size-6" />}
            title="Nenhum favorito ainda"
            description="Toque no coração de um produto no marketplace para salvá-lo aqui."
            action={<ButtonLink href="/marketplace" size="sm">Ir ao marketplace</ButtonLink>}
          />
        )
      )}
    </>
  );
}
