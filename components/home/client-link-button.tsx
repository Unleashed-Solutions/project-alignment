"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

/** Switches the active client cookie then navigates to that client's dashboard. Used by home-page callouts. */
export function ClientLinkButton({ clientId, label = "View dashboard" }: { clientId: string; label?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      size="sm"
      variant="destructive"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await fetch("/api/current-client", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ clientId }),
          });
          router.push("/dashboard");
        })
      }
    >
      {label} <ArrowRight className="size-3.5" />
    </Button>
  );
}
