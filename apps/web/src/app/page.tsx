import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-24">
      <div className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs text-muted-foreground">
        <span className="h-2 w-2 rounded-full bg-accent" />
        WAVE 0 · MONOREPO READY
      </div>
      <h1 className="mt-6 font-display text-5xl font-bold tracking-[-0.03em] text-foreground sm:text-6xl">
        OneRemo Motion Studio
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
        Platform Marketplace &amp; AI Studio untuk template motion graphics
        9:16 60fps berbasis Remotion Blueprint JSON.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button>Jelajahi Store</Button>
        <Button variant="outline">Buka AI Studio</Button>
      </div>
    </main>
  );
}
