import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonClasses } from "@/components/ui";

export function Pagination({ basePath, page, hasMore }: { basePath: string; page: number; hasMore: boolean }) {
  if (page === 1 && !hasMore) return null;
  const sep = basePath.includes("?") ? "&" : "?";
  return (
    <nav aria-label="Paginação" className="mt-4 flex items-center justify-between text-sm text-muted">
      {page > 1 ? (
        <Link href={`${basePath}${sep}pagina=${page - 1}`} className={buttonClasses("secondary", "sm")}>
          <ChevronLeft className="size-4" /> Anterior
        </Link>
      ) : (
        <span />
      )}
      <span>Página {page}</span>
      {hasMore ? (
        <Link href={`${basePath}${sep}pagina=${page + 1}`} className={buttonClasses("secondary", "sm")}>
          Próxima <ChevronRight className="size-4" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
