"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

export interface ClientRow {
  id: string;
  name: string;
  contact: string | null;
  auditor: string | null;
  auditDate: string | null;
  notes: string | null;
  _count?: { dataInfraAssets: number };
}

interface FormState {
  id?: string;
  name: string;
  contact: string;
  auditor: string;
  auditDate: string;
  notes: string;
}

const EMPTY_FORM: FormState = { name: "", contact: "", auditor: "", auditDate: "", notes: "" };

export function ClientsManager({ clients }: { clients: ClientRow[] }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = React.useState(false);

  function openCreate() {
    setForm(EMPTY_FORM);
    setOpen(true);
  }

  function openEdit(client: ClientRow) {
    setForm({
      id: client.id,
      name: client.name,
      contact: client.contact ?? "",
      auditor: client.auditor ?? "",
      auditDate: client.auditDate ? client.auditDate.slice(0, 10) : "",
      notes: client.notes ?? "",
    });
    setOpen(true);
  }

  async function handleSave() {
    if (!form.name.trim()) {
      toast.error("Client name is required");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        contact: form.contact,
        auditor: form.auditor,
        auditDate: form.auditDate || null,
        notes: form.notes,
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
      toast.success(form.id ? "Client updated" : "Client created");
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Failed to save client");
    } finally {
      setSaving(false);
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Clients &amp; Sites</h1>
          <p className="text-sm text-muted-foreground">
            Manage the organizations and sites you audit.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button onClick={openCreate} />}>
            <Plus className="size-4" /> Add Client
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{form.id ? "Edit Client" : "Add Client"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="name">Client / Site Name</Label>
                <Input
                  id="name"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Acme Manufacturing Ltd"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact">Contact</Label>
                <Input
                  id="contact"
                  value={form.contact}
                  onChange={(e) => setForm((f) => ({ ...f, contact: e.target.value }))}
                  placeholder="Jane Cooper (IT Manager)"
                />
              </div>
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
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Auditor</TableHead>
              <TableHead>Audit Date</TableHead>
              <TableHead className="w-24 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {clients.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                  No clients yet. Add your first client to get started.
                </TableCell>
              </TableRow>
            )}
            {clients.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">{c.name}</TableCell>
                <TableCell>{c.contact || "—"}</TableCell>
                <TableCell>{c.auditor || "—"}</TableCell>
                <TableCell>
                  {c.auditDate ? format(new Date(c.auditDate), "dd MMM yyyy") : "—"}
                </TableCell>
                <TableCell className="text-right space-x-1">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(c)}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(c.id)}>
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
