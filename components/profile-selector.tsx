"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ProfileOption {
  id: string;
  name: string;
  role: "CEO" | "ACCOUNT_MANAGER";
}

export function ProfileSelector({
  profiles,
  currentProfileId,
}: {
  profiles: ProfileOption[];
  currentProfileId: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  async function handleChange(profileId: string | null) {
    if (!profileId) return;
    startTransition(async () => {
      await fetch("/api/current-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId }),
      });
      router.refresh();
    });
  }

  if (profiles.length === 0) {
    return <span className="text-sm text-muted-foreground">No profiles yet</span>;
  }

  return (
    <Select
      items={Object.fromEntries(
        profiles.map((profile) => [
          profile.id,
          `${profile.name} (${profile.role === "CEO" ? "Senior Management" : "Sales"})`,
        ])
      )}
      value={currentProfileId ?? undefined}
      onValueChange={handleChange}
      disabled={pending}
    >
      <SelectTrigger
        className="w-[260px] border-border/70 bg-background/80 text-foreground shadow-sm hover:bg-accent/60 [&_svg]:text-muted-foreground"
        size="sm"
      >
        <SelectValue placeholder="Select a profile" />
      </SelectTrigger>
      <SelectContent>
        {profiles.map((profile) => (
          <SelectItem key={profile.id} value={profile.id}>
            {profile.name} ({profile.role === "CEO" ? "Senior Management" : "Sales"})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
