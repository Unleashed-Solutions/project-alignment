"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/app/actions/platform";

export function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("grid gap-1.5 text-xs font-medium text-muted-foreground", className)}>
      {label}
      {children}
    </label>
  );
}

const control =
  "h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(control, props.className)} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={cn(control, "h-auto py-2", props.className)} />;
}

export function NativeSelect({
  options,
  placeholder,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  options: readonly { value: string; label: string }[];
  placeholder?: string;
}) {
  return (
    <select {...props} className={cn(control, props.className)}>
      {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Checkbox({ label, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" {...props} className="size-4 accent-primary" />
      {label}
    </label>
  );
}

/** Runs a server action from a click, shows a toast, refreshes the page. */
export function useAction() {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const call = React.useCallback(
    (fn: () => Promise<ActionResult | unknown>, success?: string) =>
      new Promise<boolean>((resolve) =>
        start(async () => {
          const result = (await fn()) as ActionResult | undefined;
          if (result && "ok" in result && !result.ok) {
            toast.error(result.error);
            resolve(false);
            return;
          }
          if (success) toast.success(success);
          router.refresh();
          resolve(true);
        })
      ),
    [router]
  );
  return { pending, call };
}

/** A button that opens a dialog containing a form bound to a server action. */
export function FormDialog({
  trigger,
  title,
  action,
  submitLabel = "Save",
  success = "Saved",
  wide,
  children,
}: {
  trigger: React.ReactElement;
  title: string;
  action: (fd: FormData) => Promise<ActionResult>;
  submitLabel?: string;
  success?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const { pending, call } = useAction();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent className={cn(wide ? "sm:max-w-2xl" : "sm:max-w-lg", "max-h-[90vh] overflow-y-auto")}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            const fd = new FormData(event.currentTarget);
            const ok = await call(() => action(fd), success);
            if (ok) setOpen(false);
          }}
        >
          {children}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : submitLabel}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
