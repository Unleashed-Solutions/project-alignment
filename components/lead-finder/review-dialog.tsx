"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormDialog, NativeSelect, TextArea, TextInput } from "@/components/platform/form-controls";
import { saveLeadReview } from "@/app/actions/lead-finder";
import { LEAD_ROLES, type CompanyLead, type LeadSourceKind, type SavedLeadReview } from "@/lib/lead-finder";
import { LeadPredictionFields } from "@/components/workspace/commercial-fields";

export function LeadReviewDialog({
  kind, today, company, saved: persisted, suggested, onSaved,
}: {
  kind: LeadSourceKind; today: string; company?: CompanyLead; saved?: SavedLeadReview; suggested?: SavedLeadReview;
  onSaved: (review: SavedLeadReview) => void;
}) {
  const saved = persisted ?? suggested;
  const [headcount, setHeadcount] = useState(saved?.headcountKind ?? "UNKNOWN");
  const [basis, setBasis] = useState(saved?.dateBasis ?? "APPOINTMENT_ANNOUNCEMENT");
  const title = kind === "COMPANY" ? "Company and headcount review" :
    kind === "CHARITY" ? "Official charity review" :
    kind === "TENDER" ? "Public tender review" : kind === "CEO_APPOINTMENT" ? "CEO appointment review" : "Recruitment review";
  return (
    <FormDialog
      wide title={title} submitLabel="Save review" success="Review saved"
      trigger={<Button size="sm" variant="outline">{persisted ? "Review / edit" : suggested ? "Review / Save" : company ? "Review headcount" : `Add ${title.toLowerCase()}`}</Button>}
      action={async (fd) => {
        const result = await saveLeadReview(fd);
        if (result.ok) onSaved(result.review);
        return result;
      }}
    >
      <input type="hidden" name="sourceKind" value={kind} />
      <p className="text-xs text-muted-foreground">Organisation-level information only. Save explicitly; no personal profiles, contacts, scraping or client creation.</p>
      <Field label={kind === "TENDER" ? "Buyer / organisation" : "Organisation name"}>
        <TextInput name="organisationName" required maxLength={300} defaultValue={company?.name ?? saved?.organisationName ?? ""} readOnly={!!company} />
      </Field>
      {kind === "COMPANY" || kind === "CHARITY" ? (
        <Field label={kind === "COMPANY" ? "Companies House number (eight characters)" : "Linked company number, if officially confirmed (optional)"}>
          <TextInput name="companyNumber" maxLength={8} required={kind === "COMPANY"} defaultValue={company?.companyNumber ?? saved?.companyNumber ?? ""} readOnly={!!company} />
        </Field>
      ) : null}
      {kind === "CHARITY" ? (
        <>
          <Field label="Jurisdiction">
            <NativeSelect name="jurisdiction" defaultValue={saved?.jurisdiction ?? "EW"} options={[
              { value: "EW", label: "England and Wales" }, { value: "NI", label: "Northern Ireland" },
            ]} />
          </Field>
          <Field label="Official charity number"><TextInput name="reference" required maxLength={150} defaultValue={saved?.reference ?? ""} placeholder="1234567 or NIC123456" /></Field>
          <Field label="Purposes, as shown by the regulator (optional)"><TextArea name="purposes" maxLength={2000} defaultValue={saved?.purposes ?? ""} /></Field>
        </>
      ) : null}
      {["RECRUITMENT", "CEO_APPOINTMENT", "TENDER"].includes(kind) ? (
        <Field label={kind === "TENDER" ? "Notice title" : "Advert / announcement title (no individual names)"}>
          <TextInput name="title" required maxLength={300} defaultValue={saved?.title ?? ""} />
        </Field>
      ) : null}
      {kind === "RECRUITMENT" ? (
        <Field label="Explicit advertised role"><NativeSelect name="role" defaultValue={saved?.role ?? "CEO"} options={LEAD_ROLES} /></Field>
      ) : null}
      {kind === "TENDER" ? (
        <Field label="Official notice reference (not just procurement process ID)"><TextInput name="reference" required maxLength={150} defaultValue={saved?.reference ?? ""} /></Field>
      ) : null}
      {kind === "CEO_APPOINTMENT" ? (
        <Field label="Date basis">
          <NativeSelect name="dateBasis" value={basis} onChange={(e) => setBasis(e.target.value)} options={[
            { value: "APPOINTMENT_ANNOUNCEMENT", label: "Announcement date (effective date unconfirmed)" },
            { value: "APPOINTMENT_EFFECTIVE", label: "Actual effective appointment date (reliably sourced)" },
          ]} />
        </Field>
      ) : null}
      <Field label={kind === "COMPANY" ? "Incorporation date (leave unknown dates blank)" :
        kind === "CHARITY" ? "Registration date, not formation / start of operations" :
        kind === "CEO_APPOINTMENT" ? basis === "APPOINTMENT_EFFECTIVE" ? "Effective appointment date" : "Announcement date" :
        "Original publication date, not edit / fetch / closing date"}>
        <TextInput name="eventDate" type="date" max={kind === "CEO_APPOINTMENT" && basis === "APPOINTMENT_EFFECTIVE" ? undefined : today}
          defaultValue={company?.incorporatedOn ?? saved?.eventDate ?? ""} readOnly={!!company} />
      </Field>
      {kind === "CEO_APPOINTMENT" && basis === "APPOINTMENT_ANNOUNCEMENT" ? (
        <Field label="Effective start date, only if explicitly announced (optional)">
          <TextInput name="effectiveDate" type="date" defaultValue={saved?.effectiveDate ?? ""} />
        </Field>
      ) : null}
      {["RECRUITMENT", "TENDER", "CHARITY"].includes(kind) ? (
        <Field label="Status observed on the source">
          <NativeSelect name="status" defaultValue={saved?.status ?? "UNKNOWN"} options={
            kind === "CHARITY" ? [
              { value: "UNKNOWN", label: "Unknown" }, { value: "REGISTERED", label: "Registered" }, { value: "REMOVED", label: "Removed" },
            ] : [
              { value: "UNKNOWN", label: "Unknown / recheck" }, { value: "OPEN", label: "Open (manually checked)" },
              { value: "CLOSED", label: "Closed" },
              ...(kind === "TENDER" ? [{ value: "AWARD", label: "Award, not an opportunity" }, { value: "PRIOR_INFORMATION", label: "Prior information / planning, not an open tender" }] : []),
            ]
          } />
        </Field>
      ) : null}
      {["RECRUITMENT", "TENDER"].includes(kind) ? (
        <Field label="Closing / submission deadline date, if published (check time on source)">
          <TextInput name="deadlineDate" type="date" defaultValue={saved?.deadlineDate ?? ""} />
        </Field>
      ) : null}
      {kind === "TENDER" ? (
        <Field label="Published value and currency (optional; never estimated)">
          <TextInput name="publishedValue" maxLength={24} defaultValue={saved?.publishedValue ?? ""} placeholder="GBP 100000.00" />
        </Field>
      ) : null}
      {kind === "COMPANY" ? (
        <>
          <Field label="Employees / headcount">
            <NativeSelect name="headcountKind" value={headcount} onChange={(e) => setHeadcount(e.target.value)} options={[
              { value: "UNKNOWN", label: "Unknown" }, { value: "EXACT", label: "Reported exact count (manual)" }, { value: "RANGE", label: "Reported range (manual, not an exact count)" },
            ]} />
          </Field>
          {headcount !== "UNKNOWN" ? <Field label={headcount === "EXACT" ? "Reported count" : "Range minimum"}>
            <TextInput name="headcountMin" type="number" min={0} max={10000000} step={1} required defaultValue={saved?.headcountMin ?? ""} />
          </Field> : null}
          {headcount === "RANGE" ? <Field label="Range maximum"><TextInput name="headcountMax" type="number" min={0} max={10000000} step={1} required defaultValue={saved?.headcountMax ?? ""} /></Field> : null}
          <p className="text-xs text-muted-foreground">Companies House does not supply reliable headcount. Do not estimate from team pages, equate an unknown count with zero, or turn LinkedIn company-size bands into exact counts.</p>
        </>
      ) : null}
      <Field label={kind === "COMPANY" ? "User-confirmed company source URL (required for manual headcount)" : "Reviewed official / organisation source URL"}>
        <TextInput name="sourceUrl" type="url" maxLength={2048} required={kind !== "COMPANY"} defaultValue={saved?.sourceUrl ?? ""} placeholder="https://..." />
      </Field>
      <Field label="Source checked on (not the event date)">
        <TextInput name="checkedOn" type="date" max={today} defaultValue={saved?.checkedOn ?? today} />
      </Field>
      <label className="flex items-start gap-2 text-xs text-muted-foreground">
        <input type="checkbox" name="sourceConfirmed" className="mt-0.5 accent-primary" />
        I checked that this source refers to this organisation / notice, not a personal profile. This is a manual review, not automatic verification.
      </label>
      <p className="text-xs text-muted-foreground">Undated records cannot pass a dated filter. An announcement or a removed job advert is not proof that a post is filled; future appointments are not treated as already effective.</p>
      <LeadPredictionFields initial={saved?.predictedCommercial ?? null} revision={saved?.commercialRevision ?? 1} readOnly={!!saved?.opportunityId} />
    </FormDialog>
  );
}
