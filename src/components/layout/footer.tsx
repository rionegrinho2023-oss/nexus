import { landingNav, ROUTES, siteConfig } from "@/config/site";
import { Container, Logo } from "@/components/ui";

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface/50">
      <Container className="grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-4 text-sm text-muted">{siteConfig.tagline}</p>
        </div>
        <div>
          <p className="text-sm font-semibold">Plataforma</p>
          <ul className="mt-4 space-y-2.5 text-sm text-muted">
            {landingNav.slice(1).map((item) => (
              <li key={item.href}>
                <a href={item.href} className="hover:text-ink">
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold">Conta</p>
          <ul className="mt-4 space-y-2.5 text-sm text-muted">
            <li><a href={ROUTES.login} className="hover:text-ink">Entrar</a></li>
            <li><a href={ROUTES.signup} className="hover:text-ink">Criar conta</a></li>
            <li><a href={ROUTES.forgotPassword} className="hover:text-ink">Recuperar senha</a></li>
            <li><a href="#faq" className="hover:text-ink">Perguntas frequentes</a></li>
          </ul>
        </div>
      </Container>
      <Container className="flex flex-col gap-2 border-t border-line py-6 text-xs text-muted sm:flex-row sm:justify-between">
        <p>© 2026 NEXUS. Todos os direitos reservados.</p>
        <p>Valores e métricas exibidos nesta página são demonstrativos.</p>
      </Container>
    </footer>
  );
}
