export function RouteLoading() {
  return (
    <section role="status" className="site-container page-section" aria-busy="true">
      <span className="sr-only">Loading Cravzo</span>
      <div aria-hidden="true" className="grid max-w-2xl gap-4 motion-safe:animate-pulse">
        <div className="h-10 w-60 max-w-full rounded-lg bg-secondary" />
        <div className="h-5 w-full rounded-lg bg-secondary" />
        <div className="h-28 w-full rounded-2xl border border-line bg-secondary" />
      </div>
    </section>
  );
}
