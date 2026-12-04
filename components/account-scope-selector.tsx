"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { SearchableSelect } from "@/components/ui/searchable-select";

interface ParentOption {
  id: string;
  name: string;
  isMultiSite: boolean;
  children: { id: string; name: string }[];
}

export function AccountScopeSelector({
  parents,
  currentParentId,
  currentChildId,
}: {
  parents: ParentOption[];
  currentParentId: string | null;
  currentChildId: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const selectedParent = parents.find((parent) => parent.id === currentParentId) ?? parents[0] ?? null;

  function chooseParent(parentAccountId: string | null) {
    if (!parentAccountId) return;
    startTransition(async () => {
      await fetch("/api/current-parent-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parentAccountId, clearChild: true }),
      });
      router.push("/dashboard");
      router.refresh();
    });
  }

  function chooseChild(clientId: string | null) {
    if (!selectedParent) return;
    startTransition(async () => {
      if (!clientId) {
        await fetch("/api/current-parent-account", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ parentAccountId: selectedParent.id, clearChild: true }),
        });
      } else {
        await fetch("/api/current-client", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientId }),
        });
      }
      router.push("/dashboard");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="hidden text-xs font-black uppercase tracking-[0.12em] text-[#8ee8ff] sm:inline">
        Parent
      </span>
      <SearchableSelect
        options={parents.map((parent) => ({ value: parent.id, label: parent.name }))}
        value={selectedParent?.id ?? null}
        onChange={chooseParent}
        disabled={pending}
        placeholder="Choose parent"
        searchPlaceholder="Search parents..."
        emptyLabel="No parents found."
        className="w-[250px] border-border/70 bg-background/80 text-foreground shadow-sm"
        size="sm"
      />
      {selectedParent?.isMultiSite && (
        <>
          <span className="hidden text-xs font-black uppercase tracking-[0.12em] text-[#8ee8ff] sm:inline">
            Client
          </span>
          <SearchableSelect
            options={selectedParent.children.map((child) => ({ value: child.id, label: child.name }))}
            value={currentChildId}
            onChange={chooseChild}
            disabled={pending}
            placeholder="All clients"
            clearLabel="All clients"
            searchPlaceholder="Search clients..."
            emptyLabel="No clients found."
            className="w-[250px] border-border/70 bg-background/80 text-foreground shadow-sm"
            size="sm"
          />
        </>
      )}
    </div>
  );
}
