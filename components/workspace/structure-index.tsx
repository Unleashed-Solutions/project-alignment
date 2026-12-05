import Link from "next/link";
import { Pill } from "@/components/platform/ui";

export function StructureIndex({ title, description, basePath, entries }: {
  title: string; description: string; basePath: string; entries: readonly { key: string; title: string; description: string }[];
}) {
  return (
    <div className="space-y-6">
      <header className="rounded-2xl bg-navy p-6 text-white">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-brand-cyan">Align IQ workspace</p>
        <h1 className="mt-2 text-3xl font-black text-white">{title}</h1>
        <p className="mt-3 max-w-3xl text-sm text-white/75">{description}</p>
      </header>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {entries.map((entry) => (
          <Link key={entry.key} href={`${basePath}/${entry.key}`} className="rounded-2xl border bg-card p-5 transition hover:border-brand-purple hover:shadow-md">
            <Pill tone={basePath === "/marketing" ? "accent" : "neutral"}>{basePath === "/marketing" ? "Manual draft workspace" : "Planned structure"}</Pill>
            <h2 className="mt-3 font-bold">{entry.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{entry.description}</p>
            <p className="mt-4 text-sm font-semibold text-brand-purple">Open workspace &rarr;</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
