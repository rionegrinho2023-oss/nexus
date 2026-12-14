import { ShieldCheck } from "lucide-react";
import { AdminNav } from "./admin-nav";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brand-300">
        <ShieldCheck className="size-3.5" /> Administração
      </p>
      <AdminNav />
      {children}
    </>
  );
}
