"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, BriefcaseBusiness, Building2, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface RoleEntryProps {
  seniorManagementProfileId: string | null;
  salesProfiles: { id: string; name: string }[];
}

export function RoleEntry({ seniorManagementProfileId, salesProfiles }: RoleEntryProps) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [salesProfileId, setSalesProfileId] = React.useState<string>(
    salesProfiles[0]?.id ?? ""
  );

  async function activateProfile(profileId: string, destination: string) {
    startTransition(async () => {
      const response = await fetch("/api/current-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId }),
      });

      if (!response.ok) return;
      router.push(destination);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="overflow-hidden rounded-[28px] border border-[#0F3F63]/20 bg-[linear-gradient(165deg,rgba(15,63,99,0.96),rgba(20,48,75,0.94)_56%,rgba(14,165,233,0.3))] p-6 text-white shadow-[0_30px_80px_-38px_rgba(15,63,99,0.65)]">
        <div className="flex size-12 items-center justify-center rounded-2xl border border-white/15 bg-white/10">
          <ShieldCheck className="size-6" />
        </div>
        <div className="mt-5 space-y-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-sky-100/70">
              Trust leadership
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">
              Open the estate leadership view
            </h2>
          </div>
          <p className="max-w-xl text-sm leading-6 text-sky-50/80">
            See WeST-wide audit coverage, school-level risk trends, vCTO questionnaire posture, roadmap delivery, and profile administration.
          </p>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-white/8 p-3">
            <p className="flex items-center gap-2 text-sm font-medium">
              <Building2 className="size-4 text-sky-200" /> Full school estate
            </p>
            <p className="mt-1 text-xs text-sky-50/70">Executive reporting across the trust, schools, sites, and concern areas.</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/8 p-3">
            <p className="flex items-center gap-2 text-sm font-medium">
              <Users className="size-4 text-sky-200" /> Manage access profiles
            </p>
            <p className="mt-1 text-xs text-sky-50/70">Assign school visibility for delivery and account ownership.</p>
          </div>
        </div>
        <Button
          className="mt-6 h-11 rounded-xl bg-white text-[#0F3F63] hover:bg-sky-50"
          disabled={pending || !seniorManagementProfileId}
          onClick={() => seniorManagementProfileId && activateProfile(seniorManagementProfileId, "/home")}
        >
          Enter trust leadership view <ArrowRight className="size-4" />
        </Button>
      </div>

      <div className="overflow-hidden rounded-[28px] border border-[#0F3F63]/16 bg-card/88 p-6 shadow-[0_30px_80px_-42px_rgba(15,63,99,0.45)] backdrop-blur-sm">
        <div className="flex size-12 items-center justify-center rounded-2xl border border-[#0F3F63]/12 bg-[#0F3F63]/8 text-[#0F3F63] dark:border-[#0EA5E9]/15 dark:bg-[#0EA5E9]/10 dark:text-sky-200">
          <BriefcaseBusiness className="size-6" />
        </div>
        <div className="mt-5 space-y-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
              Client delivery
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">
              Choose your name and open your assigned schools
            </h2>
          </div>
          <p className="max-w-xl text-sm leading-6 text-muted-foreground">
            Delivery users see their assigned schools, with audit findings, vCTO evidence, roadmap items, and remediation projects scoped to their work.
          </p>
        </div>

        <div className="mt-6 rounded-2xl border border-border/70 bg-background/75 p-4">
          <label className="text-sm font-medium">Select your delivery profile</label>
          <Select value={salesProfileId} onValueChange={(value) => setSalesProfileId(value ?? "")}>
            <SelectTrigger className="mt-3 h-11 rounded-xl border-border/70 bg-background">
              <SelectValue               placeholder="Choose a delivery lead" />
            </SelectTrigger>
            <SelectContent>
              {salesProfiles.map((profile) => (
                <SelectItem key={profile.id} value={profile.id}>
                  {profile.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            className="mt-4 h-11 w-full rounded-xl bg-[#0F3F63] text-white hover:bg-[#0C3350]"
            disabled={pending || !salesProfileId}
            onClick={() => salesProfileId && activateProfile(salesProfileId, "/home")}
          >
            Open my workspace <ArrowRight className="size-4" />
          </Button>
        </div>

        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          Need a new delivery profile? Trust leadership can add one from the <span className="font-medium text-foreground">Profiles</span> area.
        </p>
      </div>
    </div>
  );
}
