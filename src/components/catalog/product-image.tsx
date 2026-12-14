import { GraduationCap, Package } from "lucide-react";
import { cn } from "@/lib/utils";

/** Foto do produto (link https cadastrado pelo admin) ou ilustração neutra. */
export function ProductImage({ src, alt, type, className }: { src: string | null; alt: string; type: "physical" | "digital"; className?: string }) {
  const Icon = type === "digital" ? GraduationCap : Package;
  return (
    <div className={cn("relative grid aspect-[4/3] place-items-center overflow-hidden rounded-xl border border-line bg-[radial-gradient(70%_70%_at_50%_35%,#2a2a2d,#101011_70%)]", className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- imagens externas cadastradas pelo admin
        <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />
      ) : (
        <>
          <div className="absolute size-24 rounded-full bg-brand/15 blur-2xl" aria-hidden />
          <Icon className="relative size-12 text-ink/80" strokeWidth={1.25} aria-hidden />
          <span className="sr-only">{alt}</span>
        </>
      )}
    </div>
  );
}
