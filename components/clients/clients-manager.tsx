"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Pencil, Trash2, MapPin, Building2, Building } from "lucide-react";
import { toast } from "sonner";

export interface SiteRow {
  id: string;
  name: string;
  address: string | null;
  contact: string | null;
  totalLocalDataTb?: number | null;
  auditor: string | null;
  auditDate: string | null;
  notes: string | null;
}

export interface ClientRow {
  id: string;
  name: string;
  contact: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  address?: string | null;
  userCount?: number | null;
  mailboxCount?: number | null;
  totalLocalDataTb?: number | null;
  auditor: string | null;
  auditDate: string | null;
  notes: string | null;
  isMultiSite: boolean;
  accountManagerId?: string | null;
  accountManagerName?: string | null;
  parentAccountId?: string | null;
  parentAccountName?: string | null;
  sites?: SiteRow[];
  _count?: { dataInfraAssets: number };
}

interface FormState {
  id?: string;
  name: string;
  contact: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  userCount: string;
  mailboxCount: string;
  totalLocalDataTb: string;
  auditor: string;
  auditDate: string;
  notes: string;
  isMultiSite: boolean;
  accountManagerId: string;
  parentAccountId: string;
}

interface SiteFormState {
  id?: string;
  name: string;
  address: string;
  contact: string;
  totalLocalDataTb: string;
  auditor: string;
  auditDate: string;
  notes: string;
}

const EMPTY_FORM: FormState = {
  name: "",
  contact: "",
  contactEmail: "",
  contactPhone: "",
  address: "",
  userCount: "",
  mailboxCount: "",
  totalLocalDataTb: "",
  auditor: "",
  auditDate: "",
  notes: "",
  isMultiSite: false,
  accountManagerId: "unassigned",
  parentAccountId: "unassigned",
};
const EMPTY_SITE_FORM: SiteFormState = {
  name: "",
  address: "",
  contact: "",
  totalLocalDataTb: "",
  auditor: "",
  auditDate: "",
  notes: "",
};

type CreateStep = "choice" | "single" | "multi";
type ClientTypeFilter = "all" | "single" | "multi";

export function ClientsManager({
  clients,
  canAssignAccountManager = true,
  canDeleteClients = true,
  currentProfileName = null,
  accountManagers = [],
  parentAccounts = [],
}: {
  clients: ClientRow[];
  canAssignAccountManager?: boolean;
  canDeleteClients?: boolean;
  currentProfileName?: string | null;
  accountManagers?: { id: string; name: string }[];
  parentAccounts?: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [createStep, setCreateStep] = React.useState<CreateStep>("choice");
  const [form, setForm] = React.useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = React.useState(false);
  const [parentOpen, setParentOpen] = React.useState(false);
  const [parentName, setParentName] = React.useState("");
  const [parentIsMultiSite, setParentIsMultiSite] = React.useState(false);
  const [parentSaving, setParentSaving] = React.useState(false);

  const [sitesClientId, setSitesClientId] = React.useState<string | null>(null);
  const sitesClient = sitesClientId ? clients.find((c) => c.id === sitesClientId) ?? null : null;
  const [siteFormOpen, setSiteFormOpen] = React.useState(false);
  const [siteForm, setSiteForm] = React.useState<SiteFormState>(EMPTY_SITE_FORM);
  const [siteSaving, setSiteSaving] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [accountManagerFilter, setAccountManagerFilter] = React.useState<string | null>(null);
  const [clientTypeFilter, setClientTypeFilter] = React.useState<ClientTypeFilter>("all");
  const canManageAssignments = canAssignAccountManager;
  const canDelete = canDeleteClients;

  const filteredClients = React.useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return clients.filter((client) => {
      if (accountManagerFilter && client.accountManagerId !== accountManagerFilter) return false;
      if (clientTypeFilter === "single" && client.isMultiSite) return false;
      if (clientTypeFilter === "multi" && !client.isMultiSite) return false;

      if (!normalizedQuery) return true;

      const searchFields = [
        client.name,
        client.contact,
        client.contactEmail,
        client.contactPhone,
        client.address,
        client.accountManagerName,
        client.auditor,
        ...(client.sites?.map((site) => `${site.name} ${site.address ?? ""} ${site.contact ?? ""}`) ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchFields.includes(normalizedQuery);
    });
  }, [accountManagerFilter, clientTypeFilter, clients, searchQuery]);

  function openCreate() {
    setForm({
      ...EMPTY_FORM,
      accountManagerId: canManageAssignments ? "unassigned" : EMPTY_FORM.accountManagerId,
      parentAccountId: parentAccounts[0]?.id ?? "unassigned",
    });
    setCreateStep("single");
    setOpen(true);
  }

  function openSites(client: ClientRow) {
    setSitesClientId(client.id);
  }

  function openCreateSite() {
    setSiteForm(EMPTY_SITE_FORM);
    setSiteFormOpen(true);
  }

  function openEditSite(site: SiteRow) {
    setSiteForm({
      id: site.id,
      name: site.name,
      address: site.address ?? "",
      contact: site.contact ?? "",
      totalLocalDataTb: site.totalLocalDataTb != null ? String(site.totalLocalDataTb) : "",
      auditor: site.auditor ?? "",
      auditDate: site.auditDate ? site.auditDate.slice(0, 10) : "",
      notes: site.notes ?? "",
    });
    setSiteFormOpen(true);
  }

  async function handleSaveSite() {
    if (!sitesClient) return;
    if (!siteForm.name.trim()) {
      toast.error("Site name is required");
      return;
    }
    setSiteSaving(true);
    try {
      const payload = {
        name: siteForm.name,
        address: siteForm.address,
        contact: siteForm.contact,
        totalLocalDataTb: siteForm.totalLocalDataTb.trim() ? Number(siteForm.totalLocalDataTb) : null,
        auditor: siteForm.auditor,
        auditDate: siteForm.auditDate || null,
        notes: siteForm.notes,
      };
      const res = siteForm.id
        ? await fetch(`/api/sites/${siteForm.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch(`/api/clients/${sitesClient.id}/sites`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
      if (!res.ok) throw new Error("Request failed");
      const savedSite = await res.json();
      if (!siteForm.id) {
        await fetch("/api/current-client", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientId: sitesClient.id, siteId: savedSite.id }),
        });
      }
      toast.success(siteForm.id ? "Site updated" : "Site added");
      setSiteFormOpen(false);
      router.refresh();
    } catch {
      toast.error("Failed to save site");
    } finally {
      setSiteSaving(false);
    }
  }

  async function handleDeleteSite(id: string) {
    if (!confirm("Delete this site? This cannot be undone.")) return;
    const res = await fetch(`/api/sites/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Site deleted");
      router.refresh();
    } else {
      toast.error("Failed to delete site");
    }
  }

  function openEdit(client: ClientRow) {
    setForm({
      id: client.id,
      name: client.name,
      contact: client.contact ?? "",
      contactEmail: client.contactEmail ?? "",
      contactPhone: client.contactPhone ?? "",
      address: client.address ?? "",
      userCount: client.userCount != null ? String(client.userCount) : "",
      mailboxCount: client.mailboxCount != null ? String(client.mailboxCount) : "",
      totalLocalDataTb: client.totalLocalDataTb != null ? String(client.totalLocalDataTb) : "",
      auditor: client.auditor ?? "",
      auditDate: client.auditDate ? client.auditDate.slice(0, 10) : "",
      notes: client.notes ?? "",
      isMultiSite: client.isMultiSite,
      accountManagerId: client.accountManagerId ?? "unassigned",
      parentAccountId: client.parentAccountId ?? "unassigned",
    });
    setCreateStep("single");
    setOpen(true);
  }

  async function handleSave() {
    if (!form.name.trim()) {
      toast.error("Client name is required");
      return;
    }
    if (form.parentAccountId === "unassigned") {
      toast.error("Parent is required");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        contact: form.contact,
        contactEmail: form.contactEmail,
        contactPhone: form.contactPhone,
        address: form.address,
        userCount: form.userCount.trim() ? Number(form.userCount) : null,
        mailboxCount: form.mailboxCount.trim() ? Number(form.mailboxCount) : null,
        totalLocalDataTb: form.totalLocalDataTb.trim() ? Number(form.totalLocalDataTb) : null,
        auditor: form.auditor,
        auditDate: form.auditDate || null,
        notes: form.notes,
        isMultiSite: false,
        parentAccountId: form.parentAccountId,
        ...(canManageAssignments
          ? {
              accountManagerId:
                form.accountManagerId === "unassigned" ? null : form.accountManagerId,
            }
          : {}),
      };
      const res = form.id
        ? await fetch(`/api/clients/${form.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch(`/api/clients`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
      if (!res.ok) throw new Error("Request failed");
      const saved = await res.json();
      if (!form.id) {
        await fetch("/api/current-client", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientId: saved.id }),
        });
      }
      toast.success(form.id ? "Client updated" : "Client created");
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Failed to save client");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveParent() {
    if (!parentName.trim()) {
      toast.error("Parent name is required");
      return;
    }
    setParentSaving(true);
    try {
      const response = await fetch("/api/parent-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: parentName, isMultiSite: parentIsMultiSite }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to create parent");
      toast.success("Parent created");
      setParentName("");
      setParentIsMultiSite(false);
      setParentOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create parent");
    } finally {
      setParentSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this client and all its audit data? This cannot be undone.")) return;
    const res = await fetch(`/api/clients/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Client deleted");
      router.refresh();
    } else {
      toast.error("Failed to delete client");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Parents &amp; Clients</h1>
          <p className="text-sm text-muted-foreground">
            Manage clients beneath their parent.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
        <Dialog open={parentOpen} onOpenChange={setParentOpen}>
          <DialogTrigger render={<Button variant="outline" />}>
            <Plus className="size-4" /> Add Parent
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Parent</DialogTitle>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="parentName">Parent Name</Label>
              <Input
                id="parentName"
                value={parentName}
                onChange={(event) => setParentName(event.target.value)}
                placeholder="Parent organisation name"
              />
            </div>
            <div className="space-y-2">
              <Label>Parent type</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setParentIsMultiSite(false)}
                  className={`rounded-lg border p-3 text-left text-sm ${
                    !parentIsMultiSite ? "border-primary bg-primary/5" : "border-border"
                  }`}
                >
                  <span className="block font-semibold">Single-site Parent</span>
                  <span className="text-xs text-muted-foreground">Reports run directly for this Parent.</span>
                </button>
                <button
                  type="button"
                  onClick={() => setParentIsMultiSite(true)}
                  className={`rounded-lg border p-3 text-left text-sm ${
                    parentIsMultiSite ? "border-primary bg-primary/5" : "border-border"
                  }`}
                >
                  <span className="block font-semibold">Multi-site Parent</span>
                  <span className="text-xs text-muted-foreground">Add and report across multiple Clients.</span>
                </button>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setParentOpen(false)}>Cancel</Button>
              <Button onClick={handleSaveParent} disabled={parentSaving}>
                {parentSaving ? "Saving..." : "Save Parent"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button onClick={openCreate} />}>
            <Plus className="size-4" /> Add Client
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{form.id ? "Edit Client" : "Add Client"}</DialogTitle>
            </DialogHeader>
            {createStep === "choice" && !form.id ? (
              <div className="space-y-3 py-2">
                <p className="text-sm text-muted-foreground">
                  Is this a single site, or a parent company with multiple sites to audit?
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setCreateStep("single")}
                    className="flex flex-col items-center gap-2 rounded-lg border p-4 text-center hover:border-primary hover:bg-primary/5 transition-colors"
                  >
                    <Building2 className="size-6 text-primary" />
                    <span className="text-sm font-medium">Single Site</span>
                    <span className="text-xs text-muted-foreground">
                      One location. Add audit info directly.
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateStep("multi")}
                    className="flex flex-col items-center gap-2 rounded-lg border p-4 text-center hover:border-primary hover:bg-primary/5 transition-colors"
                  >
                    <Building className="size-6 text-primary" />
                    <span className="text-sm font-medium">Multi-Site</span>
                    <span className="text-xs text-muted-foreground">
                      Parent company. Add each site&apos;s audit separately.
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="name">
                    Client Name
                  </Label>
                  <Input
                    id="name"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Acme Manufacturing Ltd"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Parent</Label>
                  <Select
                    value={form.parentAccountId}
                    onValueChange={(value) =>
                      setForm((current) => ({ ...current, parentAccountId: value ?? "unassigned" }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choose parent" />
                    </SelectTrigger>
                    <SelectContent>
                      {parentAccounts.map((parent) => (
                        <SelectItem key={parent.id} value={parent.id}>{parent.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact">Main Contact</Label>
                  <Input
                    id="contact"
                    value={form.contact}
                    onChange={(e) => setForm((f) => ({ ...f, contact: e.target.value }))}
                    placeholder="Jane Cooper (IT Manager)"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="contactEmail">Contact Email</Label>
                    <Input
                      id="contactEmail"
                      type="email"
                      value={form.contactEmail}
                      onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
                      placeholder="jane.cooper@example.com"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="contactPhone">Contact Phone</Label>
                    <Input
                      id="contactPhone"
                      value={form.contactPhone}
                      onChange={(e) => setForm((f) => ({ ...f, contactPhone: e.target.value }))}
                      placeholder="01234 567890"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="totalLocalDataTb">Total Local Data (TB)</Label>
                  <Input
                    id="totalLocalDataTb"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.totalLocalDataTb}
                    onChange={(e) => setForm((f) => ({ ...f, totalLocalDataTb: e.target.value }))}
                    placeholder="e.g. 12.5"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="address">Site Address</Label>
                  <Textarea
                    id="address"
                    value={form.address}
                    onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                    rows={2}
                    placeholder="1 High Street&#10;Manchester&#10;M1 1AA"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="userCount">Total Users</Label>
                    <Input
                      id="userCount"
                      type="number"
                      min="0"
                      value={form.userCount}
                      onChange={(e) => setForm((f) => ({ ...f, userCount: e.target.value }))}
                      placeholder="125"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="mailboxCount">Total Mailboxes</Label>
                    <Input
                      id="mailboxCount"
                      type="number"
                      min="0"
                      value={form.mailboxCount}
                      onChange={(e) => setForm((f) => ({ ...f, mailboxCount: e.target.value }))}
                      placeholder="148"
                    />
                  </div>
                </div>
                {canManageAssignments ? (
                  <div className="space-y-1.5">
                    <Label>Account Manager</Label>
                    <Select
                      value={form.accountManagerId}
                      onValueChange={(value) =>
                        setForm((f) => ({ ...f, accountManagerId: value ?? "unassigned" }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Unassigned" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unassigned">Unassigned</SelectItem>
                        {accountManagers.map((manager) => (
                          <SelectItem key={manager.id} value={manager.id}>
                            {manager.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <div className="rounded-md border border-border/70 bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                    This client will be assigned to{" "}
                    <span className="font-medium text-foreground">
                      {currentProfileName ?? "your sales profile"}
                    </span>
                    .
                  </div>
                )}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="auditor">Auditor</Label>
                      <Input
                        id="auditor"
                        value={form.auditor}
                        onChange={(e) => setForm((f) => ({ ...f, auditor: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="auditDate">Audit Date</Label>
                      <Input
                        id="auditDate"
                        type="date"
                        value={form.auditDate}
                        onChange={(e) => setForm((f) => ({ ...f, auditDate: e.target.value }))}
                      />
                    </div>
                  </div>
                <div className="space-y-1.5">
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    value={form.notes}
                    onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                    rows={3}
                  />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              {createStep !== "choice" && (
                <Button onClick={handleSave} disabled={saving}>
                  {saving ? "Saving..." : "Save"}
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      <div className="rounded-2xl border border-border/70 bg-card p-4">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(220px,0.7fr)]">
          <div className="space-y-1.5">
            <Label htmlFor="client-search">Search clients</Label>
            <Input
              id="client-search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by client, contact, owner, or address"
            />
          </div>
          {canManageAssignments ? (
            <div className="space-y-1.5">
              <Label>Account owner</Label>
              <SearchableSelect
                options={accountManagers.map((manager) => ({ value: manager.id, label: manager.name }))}
                value={accountManagerFilter}
                onChange={setAccountManagerFilter}
                placeholder="Filter by owner"
                searchPlaceholder="Search account owners..."
                clearLabel="All account owners"
                emptyLabel="No matching account owners."
                className="w-full justify-between"
                contentClassName="w-[280px]"
              />
            </div>
          ) : (
            <div className="rounded-xl border border-border/70 bg-muted/35 px-3 py-2 text-sm text-muted-foreground">
              Showing clients assigned to <span className="font-medium text-foreground">{currentProfileName ?? "this sales profile"}</span>.
            </div>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="rounded-full border border-border/70 bg-muted/35 px-2.5 py-1">
            Showing {filteredClients.length} of {clients.length} clients
          </span>
        </div>
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Parent</TableHead>
              <TableHead>Main Contact</TableHead>
              <TableHead>Users</TableHead>
              <TableHead>Mailboxes</TableHead>
              <TableHead>Auditor</TableHead>
              <TableHead>Audit Date</TableHead>
              <TableHead>Account Manager</TableHead>
              <TableHead className="w-32 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredClients.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                  {clients.length === 0
                    ? canManageAssignments
                      ? "No clients yet. Add your first client to get started."
                      : "No clients are currently assigned to this sales profile."
                    : "No clients match the current filters."}
                </TableCell>
              </TableRow>
            )}
            {filteredClients.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">
                  {c.name}
                </TableCell>
                <TableCell>{c.parentAccountName || "Unassigned"}</TableCell>
                <TableCell>{c.contact || "—"}</TableCell>
                <TableCell>{c.userCount ?? "—"}</TableCell>
                <TableCell>{c.mailboxCount ?? "—"}</TableCell>
                <TableCell>{c.auditor || "—"}</TableCell>
                <TableCell>
                  {c.auditDate ? format(new Date(c.auditDate), "dd MMM yyyy") : "—"}
                </TableCell>
                <TableCell>{c.accountManagerName || "—"}</TableCell>
                <TableCell className="text-right space-x-1">
                  {canDelete ? (
                    <>
                      <Button variant="ghost" size="icon" onClick={() => openEdit(c)}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(c.id)}>
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </>
                  ) : (
                    <Button variant="ghost" size="icon" onClick={() => openEdit(c)}>
                      <Pencil className="size-4" />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Sites management dialog for the selected client */}
      <Dialog
        open={!!sitesClientId}
        onOpenChange={(v) => {
          if (!v) setSitesClientId(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Sites — {sitesClient?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Add individual locations/sites under this client (e.g. separate offices or
                school sites in a trust).
              </p>
              <Button size="sm" onClick={openCreateSite}>
                <Plus className="size-4" /> Add Site
              </Button>
            </div>
            <div className="rounded-lg border divide-y max-h-96 overflow-y-auto">
              {(!sitesClient?.sites || sitesClient.sites.length === 0) && (
                <p className="text-sm text-muted-foreground p-4 text-center">
                  No sites yet for this client.
                </p>
              )}
              {sitesClient?.sites?.map((s) => (
                <div key={s.id} className="flex items-center justify-between p-3">
                  <div>
                    <div className="font-medium flex items-center gap-1.5">
                      <MapPin className="size-3.5 text-muted-foreground" />
                      {s.name}
                    </div>
                    {s.address && (
                      <div className="text-xs text-muted-foreground">{s.address}</div>
                    )}
                  </div>
                  <div className="space-x-1">
                    {canDelete ? (
                      <>
                        <Button variant="ghost" size="icon" onClick={() => openEditSite(s)}>
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteSite(s.id)}
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      </>
                    ) : (
                      <Button variant="ghost" size="icon" onClick={() => openEditSite(s)}>
                        <Pencil className="size-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSitesClientId(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add/edit a single site */}
      <Dialog open={siteFormOpen} onOpenChange={setSiteFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{siteForm.id ? "Edit Site" : "Add Site"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="siteName">Site Name</Label>
              <Input
                id="siteName"
                value={siteForm.name}
                onChange={(e) => setSiteForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Main Campus"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="siteAddress">Address</Label>
              <Input
                id="siteAddress"
                value={siteForm.address}
                onChange={(e) => setSiteForm((f) => ({ ...f, address: e.target.value }))}
                placeholder="1 High Street, Anytown"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="siteContact">Contact</Label>
              <Input
                id="siteContact"
                value={siteForm.contact}
                onChange={(e) => setSiteForm((f) => ({ ...f, contact: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="siteTotalLocalDataTb">Total Local Data (TB)</Label>
              <Input
                id="siteTotalLocalDataTb"
                type="number"
                min="0"
                step="0.01"
                value={siteForm.totalLocalDataTb}
                onChange={(e) => setSiteForm((f) => ({ ...f, totalLocalDataTb: e.target.value }))}
                placeholder="e.g. 12.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="siteAuditor">Auditor</Label>
                <Input
                  id="siteAuditor"
                  value={siteForm.auditor}
                  onChange={(e) => setSiteForm((f) => ({ ...f, auditor: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="siteAuditDate">Audit Date</Label>
                <Input
                  id="siteAuditDate"
                  type="date"
                  value={siteForm.auditDate}
                  onChange={(e) => setSiteForm((f) => ({ ...f, auditDate: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="siteNotes">Notes</Label>
              <Textarea
                id="siteNotes"
                value={siteForm.notes}
                onChange={(e) => setSiteForm((f) => ({ ...f, notes: e.target.value }))}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSiteFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveSite} disabled={siteSaving}>
              {siteSaving ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
