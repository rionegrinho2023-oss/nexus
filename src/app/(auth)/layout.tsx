import { Logo } from "@/components/ui";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-12">
      <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
      <div className="pointer-events-none absolute left-1/2 top-1/4 size-[520px] -translate-x-1/2 rounded-full bg-brand/15 blur-[130px]" aria-hidden />
      <div className="relative w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        {!isSupabaseConfigured() && (
          <div className="mb-4 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
            Ambiente sem banco configurado: os formulários aparecem, mas o login só funciona depois de configurar o Supabase.
          </div>
        )}
        <div className="card card-glow p-6 sm:p-8">{children}</div>
      </div>
    </div>
  );
}
