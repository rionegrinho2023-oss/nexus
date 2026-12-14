export function FormSkeleton({ fields = 2 }: { fields?: number }) {
  return (
    <div aria-busy="true" aria-label="Carregando formulário" className="grid animate-pulse gap-4">
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="grid gap-1.5">
          <div className="h-4 w-20 rounded bg-white/5" />
          <div className="h-12 rounded-xl bg-white/5" />
        </div>
      ))}
      <div className="h-12 rounded-full bg-brand/20" />
    </div>
  );
}
