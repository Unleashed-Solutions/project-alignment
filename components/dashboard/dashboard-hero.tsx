"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { LucideIcon } from "lucide-react";
import { Boxes, AlertTriangle, Rocket, ShieldCheck, Wallet, Users, GraduationCap, Laptop, UserRound, Phone, MapPin, Database, Mail } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const currencyFormatter = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  notation: "compact",
  maximumFractionDigits: 1,
});

interface HeroStat {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
}

interface HeroProfileInfo {
  icon: LucideIcon;
  label: string;
  value: string;
  field?: string;
  inputType?: "text" | "number" | "textarea";
  step?: string;
}

function formatCount(value: number | null | undefined): string {
  return value != null ? value.toLocaleString() : "—";
}

function formatTerabytes(value: number | null | undefined): string {
  return value != null ? `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })} TB` : "—";
}

/**
 * Punchy gradient hero banner for the top of the dashboard — surfaces the
 * handful of numbers a client/partner cares about most at a glance, before
 * they scroll into the detailed category/section breakdowns below.
 */
export function DashboardHero({
  clientId,
  siteId,
  clientName,
  totalAssets,
  totalFlagged,
  activeProjectCount,
  cyberPercentage,
  assetInvestment,
  userCount,
  mailboxCount,
  staffCount,
  studentCount,
  deviceCount,
  totalLocalDataTb,
  isSiteView = false,
  isAggregateView = false,
  mainContact,
  contactEmail,
  contactPhone,
  address,
  accountManagerName,
}: {
  clientId: string;
  siteId?: string | null;
  clientName: string;
  totalAssets: number;
  totalFlagged: number;
  activeProjectCount: number;
  cyberPercentage: number | null;
  assetInvestment: number | null;
  userCount: number | null;
  mailboxCount: number | null;
  staffCount?: number | null;
  studentCount?: number | null;
  deviceCount?: number | null;
  totalLocalDataTb?: number | null;
  isSiteView?: boolean;
  isAggregateView?: boolean;
  mainContact: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  accountManagerName: string | null;
}) {
  const router = useRouter();
  const [draftValues, setDraftValues] = React.useState<Record<string, string>>({
    userCount: userCount != null ? String(userCount) : "",
    mailboxCount: mailboxCount != null ? String(mailboxCount) : "",
    staffCount: staffCount != null ? String(staffCount) : "",
    studentCount: studentCount != null ? String(studentCount) : "",
    deviceCount: deviceCount != null ? String(deviceCount) : "",
    totalLocalDataTb: totalLocalDataTb != null ? String(totalLocalDataTb) : "",
    contact: mainContact ?? "",
    contactEmail: contactEmail ?? "",
    contactPhone: contactPhone ?? "",
    address: address ?? "",
  });
  const [savingField, setSavingField] = React.useState<string | null>(null);
  const estateRiskPct = totalAssets > 0 ? Math.round((totalFlagged / totalAssets) * 100) : 0;
  const riskLabel =
    totalFlagged === 0 ? "Estate healthy" : estateRiskPct < 25 ? "Low estate risk" : estateRiskPct < 50 ? "Moderate estate risk" : "Priority remediation";
  const hasWorkbookProfileFacts = staffCount != null || studentCount != null || deviceCount != null;
  const showWorkbookProfileFacts = isSiteView || hasWorkbookProfileFacts;

  const stats: HeroStat[] = [
    {
      icon: Boxes,
      label: "Assets tracked",
      value: totalAssets.toLocaleString(),
    },
    {
      icon: AlertTriangle,
      label: "Flagged for action",
      value: totalFlagged.toLocaleString(),
      hint: totalAssets > 0 ? `${estateRiskPct}% of estate` : undefined,
    },
    {
      icon: Rocket,
      label: "Active projects",
      value: activeProjectCount.toLocaleString(),
    },
    {
      icon: ShieldCheck,
      label: "Cyber maturity",
      value: cyberPercentage != null ? `${cyberPercentage}%` : "—",
    },
    {
      icon: Wallet,
      label: "Asset investment",
      value: assetInvestment != null ? currencyFormatter.format(assetInvestment) : "—",
    },
  ];

  const profileInfo: HeroProfileInfo[] = [
    ...(showWorkbookProfileFacts
      ? [
          {
            icon: Users,
            label: "Staff",
            value: formatCount(staffCount),
            field: "staffCount",
            inputType: "number" as const,
          },
          {
            icon: GraduationCap,
            label: "Students",
            value: formatCount(studentCount),
            field: "studentCount",
            inputType: "number" as const,
          },
          {
            icon: Laptop,
            label: "Devices",
            value: formatCount(deviceCount),
            field: "deviceCount",
            inputType: "number" as const,
          },
        ]
      : [
          {
            icon: Users,
            label: "Users",
            value: formatCount(userCount),
            field: "userCount",
            inputType: "number" as const,
          },
          {
            icon: Mail,
            label: "Mailboxes",
            value: formatCount(mailboxCount),
            field: "mailboxCount",
            inputType: "number" as const,
          },
          {
            icon: Laptop,
            label: "Devices",
            value: formatCount(deviceCount),
            field: "deviceCount",
            inputType: "number" as const,
          },
        ]),
    {
      icon: Database,
      label: "Local data",
      value: formatTerabytes(totalLocalDataTb),
      field: "totalLocalDataTb",
      inputType: "number",
      step: "0.01",
    },
    {
      icon: UserRound,
      label: "Main contact",
      value: mainContact || "—",
      field: "contact",
      inputType: "text",
    },
    {
      icon: Mail,
      label: "Email",
      value: contactEmail || "—",
      field: "contactEmail",
      inputType: "text",
    },
    {
      icon: Phone,
      label: "Phone",
      value: contactPhone || "—",
      field: "contactPhone",
      inputType: "text",
    },
    {
      icon: MapPin,
      label: "Site address",
      value: address || "—",
      field: "address",
      inputType: "textarea",
    },
    {
      icon: ShieldCheck,
      label: "Account owner",
      value: accountManagerName || "Senior Management",
    },
  ];

  const originalValues: Record<string, string> = {
    userCount: userCount != null ? String(userCount) : "",
    mailboxCount: mailboxCount != null ? String(mailboxCount) : "",
    staffCount: staffCount != null ? String(staffCount) : "",
    studentCount: studentCount != null ? String(studentCount) : "",
    deviceCount: deviceCount != null ? String(deviceCount) : "",
    totalLocalDataTb: totalLocalDataTb != null ? String(totalLocalDataTb) : "",
    contact: mainContact ?? "",
    contactEmail: contactEmail ?? "",
    contactPhone: contactPhone ?? "",
    address: address ?? "",
  };

  async function saveProfileField(field: string, type: "text" | "number" | "textarea" = "text") {
    const rawValue = (draftValues[field] ?? "").trim();
    const originalValue = (originalValues[field] ?? "").trim();
    if (rawValue === originalValue) return;

    const nextValue = type === "number" ? (rawValue === "" ? null : Number(rawValue)) : rawValue || null;
    if (type === "number" && nextValue !== null && (!Number.isFinite(nextValue) || Number(nextValue) < 0)) {
      toast.error("Enter a valid positive number");
      setDraftValues((current) => ({ ...current, [field]: originalValues[field] ?? "" }));
      return;
    }
    if (type === "number" && nextValue !== null && field !== "totalLocalDataTb" && !Number.isInteger(Number(nextValue))) {
      toast.error("Enter a whole number for counts");
      setDraftValues((current) => ({ ...current, [field]: originalValues[field] ?? "" }));
      return;
    }

    setSavingField(field);
    const endpoint = siteId ? `/api/sites/${siteId}` : `/api/clients/${clientId}`;
    const res = await fetch(endpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: nextValue }),
    });
    setSavingField(null);
    if (!res.ok) {
      toast.error("Failed to update dashboard detail");
      setDraftValues((current) => ({ ...current, [field]: originalValues[field] ?? "" }));
      return;
    }
    toast.success("Dashboard detail updated");
    router.refresh();
  }

  return (
    <div className="relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.25),transparent_28%),linear-gradient(135deg,#0F3F63_0%,#123D5B_38%,#141F35_100%)] p-6 text-white shadow-[0_30px_70px_-35px_rgba(2,12,27,0.9)] lg:p-7">
      <div className="absolute -right-10 -top-16 size-56 rounded-full bg-white/10 blur-2xl" aria-hidden />
      <div className="absolute -bottom-20 -left-10 size-56 rounded-full bg-black/10 blur-2xl" aria-hidden />
      <div className="absolute inset-y-0 right-0 hidden w-1/3 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.05))] lg:block" aria-hidden />
      <div className="relative space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-[0.28em] text-white/65">
            Project Alignment
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight lg:text-4xl">{clientName}</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-white/72">
            A live audit and remediation workspace combining asset lifecycle visibility, cyber posture, and roadmap delivery.
          </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 font-medium text-white/90">
            {riskLabel}
          </span>
          <span className="rounded-full border border-white/15 bg-white/8 px-3 py-1.5 text-white/75">
            {activeProjectCount} active delivery stream{activeProjectCount === 1 ? "" : "s"}
          </span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-white/15 bg-white/10 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md"
          >
            <div className="flex size-9 items-center justify-center rounded-xl border border-white/15 bg-white/10">
              <s.icon className="size-4 text-white/80" />
            </div>
            <p className="mt-4 text-2xl font-bold tabular-nums">{s.value}</p>
            <p className="mt-1 text-[11px] leading-tight text-white/70">{s.label}</p>
            {s.hint && <p className="mt-2 text-[10px] text-white/60">{s.hint}</p>}
          </div>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {profileInfo.map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-white/12 bg-[linear-gradient(180deg,rgba(255,255,255,0.12),rgba(255,255,255,0.06))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md"
            >
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/65">
                <item.icon className="size-3.5 text-white/70" />
                {item.label}
              </p>
              {item.field && (!isAggregateView || !["staffCount", "studentCount", "deviceCount", "totalLocalDataTb"].includes(item.field)) ? (
                item.inputType === "textarea" ? (
                  <Textarea
                    value={draftValues[item.field] ?? ""}
                    onChange={(event) => setDraftValues((current) => ({ ...current, [item.field!]: event.target.value }))}
                    onBlur={() => saveProfileField(item.field!, item.inputType)}
                    placeholder="Add details"
                    disabled={savingField === item.field}
                    className="mt-2 min-h-12 border-white/20 bg-white/10 text-sm font-medium text-white placeholder:text-white/45 focus-visible:ring-white/35"
                  />
                ) : (
                  <div className="mt-2 flex items-center gap-2">
                    <Input
                      type={item.inputType === "number" ? "number" : "text"}
                      min={item.inputType === "number" ? 0 : undefined}
                      step={item.step ?? (item.inputType === "number" ? "1" : undefined)}
                      inputMode={item.inputType === "number" ? "decimal" : "text"}
                      value={draftValues[item.field] ?? ""}
                      onChange={(event) => setDraftValues((current) => ({ ...current, [item.field!]: event.target.value }))}
                      onBlur={() => saveProfileField(item.field!, item.inputType)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") event.currentTarget.blur();
                      }}
                      placeholder="Add value"
                      disabled={savingField === item.field}
                      className="h-8 border-white/20 bg-white/10 text-sm font-medium text-white placeholder:text-white/45 focus-visible:ring-white/35"
                    />
                    {item.field === "totalLocalDataTb" && <span className="text-xs text-white/70">TB</span>}
                  </div>
                )
              ) : (
                <p className="mt-2 text-sm font-medium leading-6 text-white/92">
                  {item.value}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
