import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { WorkspaceEntry } from "@/components/landing/workspace-entry";
import { getWorkspacePeople } from "@/lib/current-profile";

export default async function EnterPage() {
  const people = await getWorkspacePeople();
  return (
    <main className="min-h-screen bg-ice px-5 py-10 text-navy">
      <div className="mx-auto max-w-4xl">
        <Link href="/"><Logo className="h-auto w-52" /></Link>
        <div className="mt-8 overflow-hidden rounded-3xl border bg-card shadow-xl">
          <header className="bg-navy p-7 text-white">
            <p className="text-xs font-black uppercase tracking-[0.24em] text-brand-cyan">Enter Align IQ</p>
            <h1 className="mt-2 text-3xl font-black text-white">Your workspace, your focus</h1>
            <p className="mt-3 text-sm text-white/75">Choose a workstream and your name. Any person can enter any workstream.</p>
          </header>
          <div className="space-y-6 p-7">
            <WorkspaceEntry people={people} />
            <p className="rounded-xl border border-brand-cyan/30 bg-brand-cyan/10 p-4 text-sm">
              This is profile selection, not authenticated sign-in. Everyone has full local access and all accounts are visible. Personal account assignment and permissions come later.
            </p>
            <Link href="/" className="text-sm font-semibold underline">Back to the homepage</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
