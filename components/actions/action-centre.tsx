"use client";

import * as React from "react";
import Link from "next/link";
import { format } from "date-fns";
import { AlertTriangle, CheckCircle2, FolderKanban } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ClientSiteLink } from "@/components/home/client-site-link";
import type { AssetCategorySlug } from "@/lib/asset-config";

type AssignmentFilter = "all" | "needs-action" | "in-project";

interface ActionCentreItem {
  id: string;
  clientId: string;
  clientName: string;
  siteId: string | null;
  siteName: string | null;
  category: AssetCategorySlug;
  categoryLabel: string;
  title: string;
  riskRating: string | null;
  status: string | null;
  reasons: string[];
  updatedAt: string;
  project: { projectId: string; projectName: string; taskStatus: string } | null;
}

export function ActionCentre({
  items,
  clients,
}: {
  items: ActionCentreItem[];
  clients: { id: string; name: string }[];
}) {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [clientFilterId, setClientFilterId] = React.useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = React.useState<AssetCategorySlug | "all">("all");
  const [assignmentFilter, setAssignmentFilter] = React.useState<AssignmentFilter>("needs-action");

  const filteredItems = React.useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return items.filter((item) => {
      if (clientFilterId && item.clientId !== clientFilterId) return false;
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (assignmentFilter === "needs-action" && item.project) return false;
      if (assignmentFilter === "in-project" && !item.project) return false;

      if (!normalizedQuery) return true;

      return [
        item.title,
        item.clientName,
        item.siteName,
        item.categoryLabel,
        item.riskRating,
        item.status,
        ...item.reasons,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [assignmentFilter, categoryFilter, clientFilterId, items, searchQuery]);

  const totalFlagged = items.length;
  const needsActionCount = items.filter((item) => !item.project).length;
  const inProjectCount = items.filter((item) => item.project).length;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="inline-flex rounded-full border border-primary/15 bg-primary/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-primary">
            Action Centre
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Portfolio needs action</h1>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            One filtered view for flagged estate items across every visible client, making it easier to prioritise what still needs turning into delivery work.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-amber-500/20 bg-[linear-gradient(180deg,rgba(245,158,11,0.12),rgba(255,255,255,0.9))] p-4">
          <div className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400">
            <AlertTriangle className="size-3.5" /> Total flagged
          </div>
          <p className="mt-1 text-2xl font-bold tabular-nums">{totalFlagged}</p>
        </div>
        <div className="rounded-2xl border border-red-500/20 bg-[linear-gradient(180deg,rgba(225,29,72,0.1),rgba(255,255,255,0.9))] p-4">
          <div className="flex items-center gap-1.5 text-xs text-red-700 dark:text-red-400">
            <AlertTriangle className="size-3.5" /> Not yet in a project
          </div>
          <p className="mt-1 text-2xl font-bold tabular-nums">{needsActionCount}</p>
        </div>
        <div className="rounded-2xl border border-emerald-500/20 bg-[linear-gradient(180deg,rgba(16,185,129,0.1),rgba(255,255,255,0.9))] p-4">
          <div className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="size-3.5" /> Already in delivery
          </div>
          <p className="mt-1 text-2xl font-bold tabular-nums">{inProjectCount}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-border/70 bg-card p-4">
        <div className="grid gap-3 xl:grid-cols-[minmax(0,1.5fr)_minmax(220px,0.8fr)_200px_220px]">
          <div className="space-y-1.5">
            <Label htmlFor="action-search">Search</Label>
            <Input
              id="action-search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by client, site, item, category, or reason"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Client</Label>
            <SearchableSelect
              options={clients.map((client) => ({ value: client.id, label: client.name }))}
              value={clientFilterId}
              onChange={setClientFilterId}
              placeholder="Filter by client"
              searchPlaceholder="Search clients..."
              clearLabel="All visible clients"
              emptyLabel="No matching clients."
              className="w-full justify-between"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select value={categoryFilter} onValueChange={(value) => setCategoryFilter((value as AssetCategorySlug | "all") ?? "all")}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {Array.from(new Map(items.map((item) => [item.category, item.categoryLabel])).entries()).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Delivery status</Label>
            <Select value={assignmentFilter} onValueChange={(value) => setAssignmentFilter((value as AssignmentFilter) ?? "needs-action")}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="needs-action">Needs action</SelectItem>
                <SelectItem value="in-project">Already in a project</SelectItem>
                <SelectItem value="all">All flagged items</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border/70 bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Client / Site</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Item</TableHead>
              <TableHead>Flagged because</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Updated</TableHead>
              <TableHead className="text-right">Open</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredItems.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  No flagged items match the current filters.
                </TableCell>
              </TableRow>
            )}
            {filteredItems.map((item) => (
              <TableRow key={`${item.category}:${item.id}`}>
                <TableCell className="whitespace-normal">
                  <ClientSiteLink clientId={item.clientId} siteId={item.siteId} className="font-medium hover:underline">
                    {item.clientName}
                    {item.siteName ? ` — ${item.siteName}` : ""}
                  </ClientSiteLink>
                </TableCell>
                <TableCell>{item.categoryLabel}</TableCell>
                <TableCell className="max-w-[260px] whitespace-normal">
                  <div className="space-y-1">
                    <p className="font-medium leading-5">{item.title}</p>
                    {(item.riskRating || item.status) && (
                      <div className="flex flex-wrap gap-1">
                        {item.riskRating && <Badge variant="outline">{item.riskRating}</Badge>}
                        {item.status && <Badge variant="secondary">{item.status}</Badge>}
                      </div>
                    )}
                  </div>
                </TableCell>
                <TableCell className="max-w-[280px] whitespace-normal text-muted-foreground">
                  {item.reasons.length > 0 ? (
                    <ul className="list-disc space-y-1 pl-4">
                      {item.reasons.map((reason, index) => (
                        <li key={`${item.category}:${item.id}:reason:${index}`}>{reason}</li>
                      ))}
                    </ul>
                  ) : (
                    "Flagged for review"
                  )}
                </TableCell>
                <TableCell>
                  {item.project ? (
                    <div className="space-y-1">
                      <Badge variant="secondary">{item.project.taskStatus}</Badge>
                      <p className="text-xs text-muted-foreground">{item.project.projectName}</p>
                    </div>
                  ) : (
                    <Badge className="bg-amber-500/15 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300">
                      Needs action
                    </Badge>
                  )}
                </TableCell>
                <TableCell>{format(new Date(item.updatedAt), "dd MMM yyyy")}</TableCell>
                <TableCell className="text-right">
                  {item.project ? (
                    <Link
                      href={`/projects/${item.project.projectId}`}
                      className="inline-flex items-center gap-1 rounded-md border border-border/70 px-2 py-1 text-xs transition-colors hover:bg-muted"
                    >
                      <FolderKanban className="size-3.5" /> Project
                    </Link>
                  ) : (
                    <ClientSiteLink
                      clientId={item.clientId}
                      siteId={item.siteId}
                      className="inline-flex items-center gap-1 rounded-md border border-border/70 px-2 py-1 text-xs transition-colors hover:bg-muted"
                    >
                      Open dashboard
                    </ClientSiteLink>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
