export function Stub({ title, milestone }: { title: string; milestone: string }) {
  return (
    <div className="pt-12 md:pt-20 max-w-2xl">
      <p className="text-[11px] uppercase tracking-[0.22em] text-muted mb-4">
        {milestone}
      </p>
      <h1 className="display text-6xl md:text-7xl tracking-tightest">
        {title}.
      </h1>
      <p className="mt-6 text-base text-muted">
        This room is being built. Come back at <em className="font-serif text-[var(--fg)]">{milestone}</em>.
      </p>
    </div>
  );
}
