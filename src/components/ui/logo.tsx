import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 32" className={cn("h-7 w-auto", className)} aria-hidden>
      <defs>
        <linearGradient id="nx-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff9475" />
          <stop offset="1" stopColor="#ff6038" />
        </linearGradient>
      </defs>
      <path d="M2 30 L10 2 H17 L25 20 L30 2 H38 L30 30 H23 L15 12 L10 30 Z" fill="url(#nx-g)" />
    </svg>
  );
}

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5", className)} aria-label="NEXUS — página inicial">
      <LogoMark />
      <span className="text-xl font-extrabold tracking-wide">NEXUS</span>
    </Link>
  );
}
