"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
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

interface ProfileRow {
  id: string;
  name: string;
  email: string | null;
  role: "CEO" | "ACCOUNT_MANAGER";
  assignedClientCount: number;
}

interface FormState {
  id?: string;
  name: string;
  email: string;
  role: "CEO" | "ACCOUNT_MANAGER";
}

const EMPTY_FORM: FormState = {
  name: "",
  email: "",
  role: "ACCOUNT_MANAGER",
};

export function ProfilesManager({
  profiles,
  currentProfileId,
}: {
  profiles: ProfileRow[];
  currentProfileId: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = React.useState(false);

  function openCreate() {
    setForm(EMPTY_FORM);
    setOpen(true);
  }

  function openEdit(profile: ProfileRow) {
    setForm({
      id: profile.id,
      name: profile.name,
      email: profile.email ?? "",
      role: profile.role,
    });
    setOpen(true);
  }

  async function handleSave() {
    if (!form.name.trim()) {
      toast.error("Profile name is required");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name,
        email: form.email || null,
        role: form.role,
      };
      const res = form.id
        ? await fetch(`/api/profiles/${form.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/profiles", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      if (!res.ok) throw new Error("Request failed");
      toast.success(form.id ? "Profile updated" : "Profile created");
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Failed to save profile");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(profile: ProfileRow) {
    if (profile.id === currentProfileId) {
      toast.error("Switch away from this profile before deleting it");
      return;
    }
    if (!confirm(`Delete ${profile.name}? This cannot be undone.`)) return;

    const res = await fetch(`/api/profiles/${profile.id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Profile deleted");
      router.refresh();
    } else {
      toast.error("Failed to delete profile");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Profiles</h1>
          <p className="text-sm text-muted-foreground">
            Create senior management and sales profiles, then assign clients to the right owner.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button onClick={openCreate} />}>
            <Plus className="size-4" /> Add Profile
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{form.id ? "Edit Profile" : "Add Profile"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="profileName">Name</Label>
                <Input
                  id="profileName"
                  value={form.name}
                  onChange={(e) => setForm((state) => ({ ...state, name: e.target.value }))}
                  placeholder="Alysha FH"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profileEmail">Email</Label>
                <Input
                  id="profileEmail"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((state) => ({ ...state, email: e.target.value }))}
                  placeholder="alysha.fh@example.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Role</Label>
                <Select
                  value={form.role}
                  onValueChange={(value) =>
                    setForm((state) => ({
                      ...state,
                      role: value === "CEO" ? "CEO" : "ACCOUNT_MANAGER",
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CEO">CEO</SelectItem>
                    <SelectItem value="ACCOUNT_MANAGER">Sales</SelectItem>
                  </SelectContent>
                </Select>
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
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Assigned Clients</TableHead>
              <TableHead className="w-32 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {profiles.map((profile) => (
              <TableRow key={profile.id}>
                <TableCell className="font-medium">{profile.name}</TableCell>
                <TableCell>{profile.email || "—"}</TableCell>
                <TableCell>{profile.role === "CEO" ? "Senior Management" : "Sales"}</TableCell>
                <TableCell>{profile.assignedClientCount}</TableCell>
                <TableCell className="space-x-1 text-right">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(profile)}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(profile)}>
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
