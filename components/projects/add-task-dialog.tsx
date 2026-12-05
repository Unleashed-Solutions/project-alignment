"use client";

import * as React from "react";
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
import { Plus } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

export function AddTaskDialog({
  onCreate,
}: {
  onCreate: (values: {
    title: string;
    description: string;
    startDate: string;
    dueDate: string;
    groupName: string;
    assignee: string;
    criticality: "STANDARD" | "CRITICAL";
  }) => Promise<void>;
}) {
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [startDate, setStartDate] = React.useState("");
  const [dueDate, setDueDate] = React.useState("");
  const [groupName, setGroupName] = React.useState("");
  const [assignee, setAssignee] = React.useState("");
  const [critical, setCritical] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  async function handleSave() {
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onCreate({
        title,
        description,
        startDate,
        dueDate,
        groupName,
        assignee,
        criticality: critical ? "CRITICAL" : "STANDARD",
      });
      setTitle("");
      setDescription("");
      setStartDate("");
      setDueDate("");
      setGroupName("");
      setAssignee("");
      setCritical(false);
      setOpen(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" />}>
        <Plus className="size-4" /> Add Task
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Task</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="taskTitle">Title</Label>
            <Input id="taskTitle" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="taskDesc">Description</Label>
            <Textarea
              id="taskDesc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="taskStart">Start Date</Label>
              <Input
                id="taskStart"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="taskDue">End Date</Label>
              <Input
                id="taskDue"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="taskGroup">Task Group</Label>
              <Input
                id="taskGroup"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="e.g. Configuration"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="taskAssignee">Engineer</Label>
              <Input
                id="taskAssignee"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                placeholder="e.g. Alex"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              checked={critical}
              onCheckedChange={(v) => setCritical(Boolean(v))}
              id="taskCritical"
            />
            <Label htmlFor="taskCritical">Mark as critical</Label>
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
  );
}
