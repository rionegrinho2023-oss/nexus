import { CookingPot, GraduationCap, Headphones, Watch } from "lucide-react";
import type { DemoProduct } from "@/lib/demo-data";
import { cn } from "@/lib/utils";

const icons = {
  headphones: Headphones,
  watch: Watch,
  airfryer: CookingPot,
  course: GraduationCap,
};

/** Ilustração vetorial do produto (sem fotos de terceiros). */
export function ProductArt({ icon, className }: { icon: DemoProduct["icon"]; className?: string }) {
  const Icon = icons[icon];
  return (
    <div
      className={cn(
        "relative grid aspect-[4/3] place-items-center overflow-hidden rounded-2xl border border-line bg-[radial-gradient(70%_70%_at_50%_35%,#2a2a2d,#101011_70%)]",
        className,
      )}
    >
      <div className="absolute inset-x-6 bottom-4 h-6 rounded-[50%] bg-black/70 blur-md" aria-hidden />
      <div className="absolute size-28 rounded-full bg-brand/15 blur-2xl" aria-hidden />
      <Icon className="relative size-16 text-ink drop-shadow-[0_8px_24px_rgba(255,96,56,0.35)]" strokeWidth={1.25} />
    </div>
  );
}
