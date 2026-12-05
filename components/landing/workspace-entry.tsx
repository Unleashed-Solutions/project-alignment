"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { WORKSTREAMS, type Workstream, type WorkspacePerson } from "@/lib/workspace-identity";

export function WorkspaceEntry({ people }: { people: WorkspacePerson[] }) {
  const router = useRouter();
  const [personKey, setPersonKey] = useState("");
  const [workstream, setWorkstream] = useState<Workstream>("sales");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function enter() {
    setError("");
    startTransition(async () => {
      try {
        const response = await fetch("/api/workspace-entry", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ personKey, workstream }),
        });
        const result = await response.json();
        if (!response.ok) { setError(result.error ?? "Workspace selection failed."); return; }
        router.push("/homepage");
        router.refresh();
      } catch {
        setError("Could not open the workspace. Check the local server and try again.");
      }
    });
  }

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-3 font-semibold">Which workspace are you entering?</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {WORKSTREAMS.map((entry) => (
            <label key={entry.key} className={`cursor-pointer rounded-2xl border-2 p-4 font-bold ${workstream === entry.key ? "border-brand-cyan bg-brand-cyan/10" : "border-border bg-card"}`}>
              <input className="mr-2 accent-brand-cyan" type="radio" name="workstream" value={entry.key} checked={workstream === entry.key} onChange={() => setWorkstream(entry.key)} />
              {entry.label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block font-semibold">
        Who is entering Align IQ?
        <select className="mt-3 block h-12 w-full rounded-xl border bg-background px-3 font-normal" value={personKey} onChange={(event) => setPersonKey(event.target.value)}>
          <option value="">Choose your name</option>
          {people.map((person) => <option key={person.key} value={person.key}>{person.name} - {person.title}</option>)}
        </select>
      </label>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {!people.length ? <p role="alert" className="text-sm text-destructive">No workspace people configured. Add the local display configuration before entering.</p> : null}
      <Button className="h-12 bg-navy px-6 text-white hover:bg-brand-purple" disabled={pending || !personKey} onClick={enter}>
        {pending ? "Opening workspace..." : "Open my Homepage"}
      </Button>
    </div>
  );
}
