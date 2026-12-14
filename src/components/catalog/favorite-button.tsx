"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { toggleFavoriteAction } from "@/app/(app)/marketplace/actions";
import { cn } from "@/lib/utils";

export function FavoriteButton({ productId, productName, initial, withLabel = false, className }: { productId: string; productName: string; initial: boolean; withLabel?: boolean; className?: string }) {
  const [saved, setSaved] = useState(initial);
  const [optimistic, setOptimistic] = useOptimistic(saved);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();

  const toggle = () =>
    start(async () => {
      const next = !optimistic;
      setOptimistic(next);
      setError(undefined);
      const res = await toggleFavoriteAction(productId, next);
      if (res.error) setError(res.error);
      else setSaved(next);
    });

  const label = optimistic ? `Remover ${productName} dos favoritos` : `Favoritar ${productName}`;
  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={optimistic}
        aria-label={label}
        title={label}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-full border backdrop-blur transition-colors",
          withLabel ? "h-11 px-5 text-sm font-semibold" : "size-9",
          optimistic ? "border-brand/60 bg-brand/15 text-brand" : "border-line-strong bg-black/50 text-ink-soft hover:text-ink",
          className,
        )}
      >
        <Heart className={cn("size-4", optimistic && "fill-current")} />
        {withLabel && (optimistic ? "Nos favoritos" : "Favoritar")}
      </button>
      {error && (
        <span role="alert" className="mt-1 rounded bg-black/70 px-2 py-0.5 text-[11px] text-red-200">
          {error}
        </span>
      )}
    </span>
  );
}
