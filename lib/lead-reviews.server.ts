import "server-only";
import { createHash } from "node:crypto";
import type { LeadReview } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentProfile } from "@/lib/current-profile";
import { LeadInputError, parseLeadReview, type LeadSourceKind, type SavedLeadReview } from "@/lib/lead-finder";

export class LeadProfileError extends Error {}

export async function requireLeadProfile() {
  const profile = await getCurrentProfile();
  if (!profile) throw new LeadProfileError("Set up a local staff profile before searching or saving reviews.");
  return profile;
}

function serialize(row: LeadReview): SavedLeadReview {
  const date = (value: Date | null) => value?.toISOString().slice(0, 10) ?? null;
  return {
    recordKey: row.recordKey, sourceKind: row.sourceKind as LeadSourceKind,
    organisationName: row.organisationName, companyNumber: row.companyNumber,
    title: row.title, role: row.role, reference: row.reference, jurisdiction: row.jurisdiction,
    purposes: row.purposes, eventDate: date(row.eventDate), dateBasis: row.dateBasis,
    effectiveDate: date(row.effectiveDate), sourceUrl: row.sourceUrl, checkedOn: date(row.checkedOn),
    status: row.status, deadlineDate: date(row.deadlineDate), publishedValue: row.publishedValue,
    headcountKind: row.headcountKind, headcountMin: row.headcountMin, headcountMax: row.headcountMax,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function recentLeadReviews(profileId: string) {
  return (await prisma.leadReview.findMany({
    where: { profileId }, orderBy: { updatedAt: "desc" }, take: 100,
  })).map(serialize);
}

export async function companyLeadReviews(profileId: string, companyNumbers: string[]) {
  return (await prisma.leadReview.findMany({
    where: { profileId, sourceKind: "COMPANY", companyNumber: { in: companyNumbers } },
  })).map(serialize);
}

export async function persistLeadReview(fd: FormData) {
  try {
    const profile = await requireLeadProfile();
    const data = parseLeadReview(fd);
    const key = data.sourceKind === "COMPANY" ? `COMPANY:${data.companyNumber}` :
      data.sourceKind === "CHARITY" ? `CHARITY:${data.jurisdiction}:${data.reference}` :
      `${data.sourceKind}:${createHash("sha256").update(
        data.sourceKind === "TENDER" ? `${new URL(data.sourceUrl!).hostname}:${data.reference}` : data.sourceUrl!,
      ).digest("hex")}`;
    const row = await prisma.leadReview.upsert({
      where: { profileId_recordKey: { profileId: profile.id, recordKey: key } },
      create: { profileId: profile.id, recordKey: key, ...data }, update: data,
    });
    return { ok: true as const, review: serialize(row) };
  } catch (error) {
    if (error instanceof LeadInputError || error instanceof LeadProfileError) return { ok: false as const, error: error.message };
    console.error("Lead review could not be saved:", error instanceof Error ? error.name : "Unknown error");
    return { ok: false as const, error: "The review could not be saved. Please try again; your existing data has not been replaced." };
  }
}
