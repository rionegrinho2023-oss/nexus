import type { Metadata } from "next";
import { FolderKanban } from "lucide-react";
import { Alert } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { requireUser } from "@/lib/auth/dal";
import { listProjects } from "@/lib/data/account";
import { formatDate } from "@/lib/utils";
import { DeleteProject } from "./delete-project";
import { ProjectForm } from "./project-form";

export const metadata: Metadata = { title: "Projetos" };

export default async function ProjectsPage() {
  const user = await requireUser();
  const { projects, failed } = await listProjects(user.id);

  return (
    <>
      <PageHeader title="Projetos" description="Organize suas campanhas por produto, nicho ou cliente." />
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <section className="card p-5" aria-labelledby="lista-projetos">
          <h2 id="lista-projetos" className="font-semibold">
            Seus projetos <span className="text-muted">({projects.length})</span>
          </h2>
          {failed && (
            <div className="mt-4">
              <Alert>Não foi possível carregar seus projetos. Atualize a página.</Alert>
            </div>
          )}
          {projects.length ? (
            <ul className="mt-4 divide-y divide-line">
              {projects.map((p) => (
                <li key={p.id} className="flex items-start gap-3 py-4">
                  <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-brand/12 text-brand">
                    <FolderKanban className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{p.name}</p>
                    {p.description && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{p.description}</p>}
                    <p className="mt-1 text-xs text-muted">Criado em {formatDate(p.created_at)}</p>
                  </div>
                  <DeleteProject id={p.id} name={p.name} />
                </li>
              ))}
            </ul>
          ) : (
            !failed && (
              <div className="mt-4">
                <EmptyState icon={<FolderKanban className="size-6" />} title="Nenhum projeto ainda" description="Crie seu primeiro projeto no formulário ao lado." />
              </div>
            )
          )}
        </section>
        <section className="card h-fit p-5" aria-labelledby="novo-projeto">
          <h2 id="novo-projeto" className="mb-4 font-semibold">
            Novo projeto
          </h2>
          <ProjectForm />
        </section>
      </div>
    </>
  );
}
