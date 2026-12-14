import { Lightbulb } from "lucide-react";
import { CopyButton } from "@/components/catalog/copy-button";
import type { StudioOutput } from "@/lib/ai/prompts";

export function StudioResult({ output }: { output: StudioOutput }) {
  const tags = output.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ");
  return (
    <div className="grid gap-3">
      {output.variacoes.map((v, i) => (
        <article key={i} className="rounded-xl border border-line bg-surface-2/60 p-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-medium">
              <span className="text-muted">{i + 1}.</span> {v.titulo}
            </h3>
            <CopyButton value={tags ? `${v.texto}\n\n${tags}` : v.texto} />
          </div>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">{v.texto}</p>
        </article>
      ))}
      {tags && <p className="text-sm text-brand-300">{tags}</p>}
      {output.dica && (
        <p className="flex gap-2 text-sm text-muted">
          <Lightbulb className="mt-0.5 size-4 shrink-0 text-brand" /> {output.dica}
        </p>
      )}
    </div>
  );
}
