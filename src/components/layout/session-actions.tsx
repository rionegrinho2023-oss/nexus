import { ArrowRight, LayoutDashboard } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { ROUTES } from "@/config/site";
import { getCurrentUser } from "@/lib/auth/dal";

/**
 * Botões que dependem da sessão na página inicial. Lidos no servidor a cada visita
 * (ficam dentro de <Suspense>), então mudam sozinhos depois de entrar ou sair, sem recarregar.
 */
export async function NavbarSessionActions({ mobile = false }: { mobile?: boolean }) {
  const user = await getCurrentUser();
  if (user) {
    return (
      <ButtonLink href={ROUTES.dashboard} size={mobile ? undefined : "sm"}>
        <LayoutDashboard className="size-4" /> Ir para o painel
      </ButtonLink>
    );
  }
  return mobile ? <GuestMobileActions /> : <GuestDesktopActions />;
}

export function GuestDesktopActions() {
  return (
    <>
      <ButtonLink href={ROUTES.signup} variant="ghost" size="sm">
        Criar conta
      </ButtonLink>
      <ButtonLink href={ROUTES.login} size="sm">
        Entrar <ArrowRight className="size-4" />
      </ButtonLink>
    </>
  );
}

export function GuestMobileActions() {
  return (
    <>
      <ButtonLink href={ROUTES.login}>Entrar</ButtonLink>
      <ButtonLink href={ROUTES.signup} variant="secondary">
        Criar conta
      </ButtonLink>
    </>
  );
}

/** Botão principal do topo: visitante cria conta; quem já entrou vai para o painel. */
export async function HeroPrimaryCta() {
  const user = await getCurrentUser();
  return user ? (
    <ButtonLink href={ROUTES.dashboard} size="lg">
      Ir para o painel <ArrowRight className="size-4" />
    </ButtonLink>
  ) : (
    <GuestHeroCta />
  );
}

export function GuestHeroCta() {
  return (
    <ButtonLink href={ROUTES.signup} size="lg">
      Começar agora <ArrowRight className="size-4" />
    </ButtonLink>
  );
}
