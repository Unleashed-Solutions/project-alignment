"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, NativeSelect, TextInput } from "@/components/platform/form-controls";
import { EmptyState, Pill, Section } from "@/components/platform/ui";
import { LeadReviewDialog } from "./review-dialog";
import {
  dateInLeadRange, headcountLabel, leadDateRange, LEAD_PAGE_SIZE, LEAD_RESULT_LIMIT,
  LEAD_ROLES, LEAD_TIMEFRAMES, sourceSearchLink,
  type CompanyLead, type CompanySearchResult, type LeadSourceKind, type LeadTimeframe, type SavedLeadReview,
  type TenderNotice, type TenderSearchResult,
} from "@/lib/lead-finder";

const TABS = [
  { value: "COMPANY", label: "Companies" }, { value: "CHARITY", label: "New charities" },
  { value: "RECRUITMENT", label: "Leadership signals" }, { value: "TENDER", label: "Public tenders" },
] as const;

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-lg border bg-white px-3 py-2 text-xs font-semibold text-navy hover:border-brand-cyan hover:bg-ice">{children}</a>;
}

function reviewStatus(review: SavedLeadReview, today: string) {
  if (review.sourceKind === "CEO_APPOINTMENT") {
    const effective = review.dateBasis === "APPOINTMENT_EFFECTIVE" ? review.eventDate : review.effectiveDate;
    if (effective && effective > today) return "Announced / future start, not filled";
    return review.dateBasis === "APPOINTMENT_EFFECTIVE" && review.eventDate
      ? "Effective appointment (manual source)" : "CEO announcement, effective date unconfirmed";
  }
  if (review.status === "OPEN" && review.deadlineDate && review.deadlineDate < today) return "Closing date passed, not open";
  return `${review.status.replaceAll("_", " ").toLowerCase()} (manual)`;
}

export function LeadFinder({
  configured, profileAvailable, initialReviews, today,
}: {
  configured: boolean; profileAvailable: boolean; initialReviews: SavedLeadReview[]; today: string;
}) {
  const [tab, setTab] = useState<LeadSourceKind>("COMPANY");
  const [timeframe, setTimeframe] = useState<LeadTimeframe>("3m");
  const [asOf, setAsOf] = useState(today);
  const [sic, setSic] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompanySearchResult | null>(null);
  const [companies, setCompanies] = useState<CompanyLead[]>([]);
  const [localReviews, setLocalReviews] = useState<Record<string, SavedLeadReview>>({});
  const [roles, setRoles] = useState<string[]>(LEAD_ROLES.map((r) => r.value));
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [reviewType, setReviewType] = useState<string>("ALL");
  const [tenderTopics, setTenderTopics] = useState(["Managed IT services", "Cyber security"]);
  const [tenderResult, setTenderResult] = useState<TenderSearchResult | null>(null);
  const [tenders, setTenders] = useState<TenderNotice[]>([]);
  const [tenderError, setTenderError] = useState<string | null>(null);
  const range = leadDateRange(timeframe, asOf);
  const reviewMap = new Map(initialReviews.map((r) => [r.recordKey, r]));
  for (const review of Object.values(localReviews)) reviewMap.set(review.recordKey, review);
  const sourceReviews = [...reviewMap.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 100).filter((review) =>
    (reviewType === "ALL" || review.sourceKind === reviewType) &&
    (review.sourceKind !== "RECRUITMENT" || roles.includes(review.role ?? "")));
  const visibleReviews = sourceReviews.filter((review) => showAllReviews || dateInLeadRange(review.eventDate, range));
  const availableCompanies = ["ALL", "COMPANY"].includes(reviewType) ? companies.filter((company) => dateInLeadRange(company.incorporatedOn, range)) : [];
  const availableTenders = ["ALL", "TENDER"].includes(reviewType) ? tenders.filter((notice) => dateInLeadRange(notice.publishedOn, range)) : [];
  const separateReviews = visibleReviews.filter((review) =>
    !availableCompanies.some((company) => review.sourceKind === "COMPANY" && review.companyNumber === company.companyNumber) &&
    !availableTenders.some((notice) => review.sourceKind === "TENDER" && review.reference === notice.id &&
      review.sourceUrl && ["find-tender.service.gov.uk", "www.find-tender.service.gov.uk"].includes(new URL(review.sourceUrl).hostname)));
  const onSaved = (review: SavedLeadReview) => setLocalReviews((previous) => ({ ...previous, [review.recordKey]: review }));
  const roleQuery = LEAD_ROLES.filter((r) => roles.includes(r.value)).map((r) => r.query).join(" OR ");
  const tenderQuery = tenderTopics.map((topic) => topic === "Managed IT services"
    ? '"managed IT services" OR "IT managed services" OR "IT support services"' : '"cyber security" OR "cybersecurity"').join(" OR ");

  async function search(loadMore = false) {
    setPending(true);
    setError(null);
    if (!loadMore) { setCompanies([]); setResult(null); }
    const params = new URLSearchParams({
      timeframe: loadMore && result ? result.criteria.timeframe : timeframe,
      sic: loadMore && result ? result.criteria.sicCodes.join(",") : sic,
      page: String(loadMore && result ? result.criteria.page + 1 : 1),
    });
    if (loadMore && result) params.set("asOf", result.criteria.range.to);
    try {
      const response = await fetch(`/api/lead-finder/companies?${params}`, { cache: "no-store" });
      if (!response.ok) {
        const body: unknown = await response.json();
        throw new Error(body && typeof body === "object" && "error" in body && typeof body.error === "string"
          ? body.error : `Search failed (HTTP ${response.status}).`);
      }

      const data: CompanySearchResult & { reviews: SavedLeadReview[] } = await response.json();
      setResult(data);
      setAsOf(data.criteria.range.to);
      setCompanies((previous) => [...new Map([
        ...(loadMore ? previous : []), ...data.companies,
      ].map((company) => [company.companyNumber, company])).values()]);
      setLocalReviews((previous) => ({ ...previous, ...Object.fromEntries(data.reviews.map((r) => [r.recordKey, r])) }));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Search failed. No results were added.");
    } finally {
      setPending(false);
    }
  }

  async function searchTenders(loadMore = false) {
    setPending(true);
    setTenderError(null);
    if (!loadMore) { setTenders([]); setTenderResult(null); }
    const params = loadMore && tenderResult?.next ? new URLSearchParams({ next: tenderResult.next }) :
      new URLSearchParams({ timeframe, topics: tenderTopics.map((topic) => topic === "Managed IT services" ? "managed-it" : "cyber-security").join(",") });
    try {
      const response = await fetch(`/api/lead-finder/tenders?${params}`, { cache: "no-store" });
      if (!response.ok) {
        const body: unknown = await response.json();
        throw new Error(body && typeof body === "object" && "error" in body && typeof body.error === "string"
          ? body.error : `Tender search failed (HTTP ${response.status}).`);
      }
      const data: TenderSearchResult = await response.json();
      setTenderResult(data);
      setAsOf(data.range.to);
      setTenders((previous) => [...new Map([...(loadMore ? previous : []), ...data.notices].map((notice) => [notice.id, notice])).values()]);
    } catch (failure) {
      setTenderError(failure instanceof Error ? failure.message : "Tender search failed. No new records were added.");
    } finally { setPending(false); }
  }

  return (
    <div className="space-y-5" data-lead-finder>
      <Section title="Shared timeframe" description="Rolling windows, not disjoint buckets. Dates use Europe/London; seven days includes today plus the previous six calendar dates.">
        <div className="flex flex-wrap items-end gap-4">
          <Field label="When the event / listing was created" className="min-w-52">
            <NativeSelect value={timeframe} disabled={pending} options={LEAD_TIMEFRAMES} onChange={(e) => {
              const selected = LEAD_TIMEFRAMES.find((p) => p.value === e.target.value);
              if (selected) { setTimeframe(selected.value); setResult(null); setCompanies([]); setError(null); setTenderResult(null); setTenders([]); setTenderError(null); }
            }} />
          </Field>
          <p className="pb-2 text-sm font-semibold text-navy">{range.from} to {range.to}, inclusive (UK dates)</p>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Incorporation for companies; registration for charities; original advert publication for recruitment; effective appointment or clearly labelled announcement date for CEO signals; notice publication for tenders. Unknown dates are excluded from dated views. Checked / edited / indexed dates are never substituted.</p>
      </Section>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Lead source">
        {TABS.map((item) => <Button key={item.value} variant={tab === item.value ? "default" : "outline"} onClick={() => setTab(item.value)}>{item.label}</Button>)}
      </div>
      {!profileAvailable ? <p role="alert" className="rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm text-navy">Set up a local staff profile before searching or saving reviews. Source guidance remains available.</p> : null}

      {tab === "COMPANY" ? (
        <Section title="Companies House incorporation search" description="UK registered companies only, not every UK business or charity. Sector criteria use the official five-digit SIC codes.">
          {!configured ? <div role="status" className="mb-4 rounded-xl border border-brand-cyan/40 bg-ice p-4 text-sm text-navy">
            <strong>Configuration needed.</strong> Real API searches are unavailable until COMPANIES_HOUSE_API_KEY is supplied privately in the server environment and the app is restarted. Never paste a key into this page or chat. Manual company review remains available; no sample results are substituted.
          </div> : null}
          <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); void search(); }}>
            <Field label="Sector / SIC codes (comma separated; blank = all sectors)" className="min-w-64 flex-1">
              <TextInput value={sic} maxLength={100} onChange={(e) => setSic(e.target.value)} placeholder="62020, 62090" disabled={pending} />
            </Field>
            <Button disabled={pending || !configured || !profileAvailable} type="submit">{pending ? "Searching..." : "Search companies"}</Button>
          </form>
          <div className="mt-3 flex flex-wrap gap-2">
            <ExternalLink href="https://resources.companieshouse.gov.uk/sic/">Official SIC / industry lookup</ExternalLink>
            <ExternalLink href="https://find-and-update.company-information.service.gov.uk/advanced-search">Manual Companies House search</ExternalLink>
            {profileAvailable ? <LeadReviewDialog kind="COMPANY" today={asOf} onSaved={onSaved} /> : null}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{LEAD_PAGE_SIZE} results per explicit request; at most {LEAD_RESULT_LIMIT} records per search. This is not a harvest of all UK incorporations. Companies House permits 600 requests per five minutes; rate limits and failures are shown, never retried automatically. A registered office is not proof of trading location.</p>
          {error ? <p role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
          {result ? (
            <div className="mt-5 space-y-3">
              <p className="text-sm font-semibold">{companies.length.toLocaleString()} unique companies loaded; {result.totalMatches.toLocaleString()} matches reported by Companies House.</p>
              <p className="text-xs text-muted-foreground">Applied window: {result.criteria.range.from} to {result.criteria.range.to}. SIC: {result.criteria.sicCodes.join(", ") || "all sectors"}. Registry changes can affect later pages; loaded results are deduplicated by company number.</p>
              {result.fetchedAt ? <p className="text-xs text-muted-foreground">Last fetched: {new Date(result.fetchedAt).toLocaleString("en-GB", { timeZone: "Europe/London" })} (UK time).</p> : null}
              {result.totalMatches > LEAD_RESULT_LIMIT ? <p className="text-sm text-amber-800">Coverage capped at the first {LEAD_RESULT_LIMIT} provider results. Narrow the timeframe or SIC criteria; this is not complete market coverage.</p> : null}
              {result.excludedUndated || result.excludedOutsideWindow || result.excludedSector ? <p className="text-xs text-amber-800">This page excluded {result.excludedUndated} undated, {result.excludedOutsideWindow} out-of-window and {result.excludedSector} non-matching / missing-SIC records. Provider totals may include excluded records.</p> : null}
              {companies.length ? <div className="overflow-x-auto rounded-xl border"><table className="w-full text-left text-xs">
                <thead className="bg-navy text-white"><tr>{["Company", "Incorporated / status", "Industry (SIC)", "Registered office", "Employees", "Review / sources"].map((label) => <th key={label} className="p-3 font-semibold">{label}</th>)}</tr></thead>
                <tbody>{companies.map((company) => {
                  const review = reviewMap.get(`COMPANY:${company.companyNumber}`);
                  return <tr key={company.companyNumber} className="border-t align-top">
                    <td className="min-w-44 p-3"><a className="font-semibold text-navy underline" href={company.sourceUrl} target="_blank" rel="noopener noreferrer">{company.name}</a><p className="mt-1 text-muted-foreground">{company.companyNumber}</p></td>
                    <td className="p-3">{company.incorporatedOn}<p className="mt-1">{company.status}</p></td>
                    <td className="p-3">{company.sicCodes.join(", ") || "Not provided"}</td>
                    <td className="min-w-48 p-3">{company.registeredOffice ?? "Not provided"}</td>
                    <td className="min-w-36 p-3">{headcountLabel(review)}{review?.sourceUrl ? <p className="mt-1 text-muted-foreground">Source checked {review.checkedOn}; manual, not verified automatically.</p> : null}</td>
                    <td className="min-w-56 space-y-2 p-3">
                      <LeadReviewDialog kind="COMPANY" today={asOf} company={company} saved={review} onSaved={onSaved} />
                      <div className="flex flex-wrap gap-1">{[
                        ["LinkedIn", "linkedin.com/company"], ["Beauhurst", "beauhurst.com"], ["CompanyData", "companydata.com"],
                      ].map(([label, domain]) => <ExternalLink key={domain} href={sourceSearchLink(domain, `"${company.name}"`)}>{label} search</ExternalLink>)}</div>
                      <p className="text-[11px] text-muted-foreground">Search links, not verified company matches. No paid data is accessed.</p>
                    </td>
                  </tr>;
                })}</tbody>
              </table></div> : <EmptyState>{result.totalMatches === 0 ? "Companies House reported no matches." : "No dated matching companies were returned in the loaded pages; see coverage / exclusions above."}</EmptyState>}
              {result.hasNext ? <Button variant="outline" disabled={pending} onClick={() => void search(true)}>{pending ? "Loading..." : `Load next ${LEAD_PAGE_SIZE}`}</Button> : null}
            </div>
          ) : configured ? <p className="mt-4 text-sm text-muted-foreground">Choose a timeframe and sector, then search. No background requests or bulk imports run.</p> : null}
        </Section>
      ) : null}

      {tab === "CHARITY" ? (
        <Section title="Newly registered charities" description="Manual official-register review in this first version. Registration is not the organisation's formation date or start of operations.">
          <p className="mb-4 rounded-xl border border-brand-purple/30 bg-brand-purple/5 p-3 text-sm text-navy">No UK-wide automated results or unique-charity count is claimed. England/Wales API access needs a private key; Northern Ireland is manual here. Scotland has marketing-use restrictions and is reference / due-diligence only, not imported into saved leads.</p>
          <div className="grid gap-3 md:grid-cols-3">
            <SourceCard title="England and Wales" description="Charity Commission register. Check registration date, charity number, status and purposes on the actual record. Includes unincorporated charities.">
              <ExternalLink href="https://register-of-charities.charitycommission.gov.uk/">Official register</ExternalLink>
              <ExternalLink href="https://api-portal.charitycommission.gov.uk/">API access / documentation</ExternalLink>
            </SourceCard>
            <SourceCard title="Scotland" description="OSCR refuses API access for marketing; download terms prohibit direct marketing. Do not copy/import Scottish register data into prospect lists. Latest-changes reports are weekly, not a Today feed.">
              <ExternalLink href="https://www.oscr.org.uk/about-charities/search-the-register/view-the-latest-changes/">OSCR reference report</ExternalLink>
              <ExternalLink href="https://www.oscr.org.uk/about-charities/search-the-register/download-the-scottish-charity-register/">OSCR usage terms</ExternalLink>
            </SourceCard>
            <SourceCard title="Northern Ireland" description="Charity Commission for Northern Ireland register. Use NIC number and official registration date; no automatic date-filtered API is connected here.">
              <ExternalLink href="https://www.charitycommissionni.org.uk/charity-search/">Official register</ExternalLink>
            </SourceCard>
          </div>
          <p className="my-4 text-xs text-muted-foreground">Requested registration window: {range.from} to {range.to}. Apply it manually on official records; these external links do not apply this exact filter. Records from different regulators may describe the same organisation. Cross-check officially confirmed company numbers; never add regulator counts together as a UK unique total.</p>
          {profileAvailable ? <LeadReviewDialog kind="CHARITY" today={asOf} onSaved={onSaved} /> : null}
        </Section>
      ) : null}

      {tab === "RECRUITMENT" ? (
        <Section title="Leadership recruitment and CEO appointments" description="Free source/search links and manual reviews, not a scraped or automatically verified job feed.">
          <div className="mb-4 flex flex-wrap gap-3">{LEAD_ROLES.map((role) => <label key={role.value} className="flex items-center gap-2 text-xs font-medium">
            <input type="checkbox" className="accent-primary" checked={roles.includes(role.value)} onChange={(e) => setRoles((previous) => e.target.checked ? [...previous, role.value] : previous.filter((r) => r !== role.value))} />{role.label}
          </label>)}</div>
          <div className="grid gap-3 md:grid-cols-2">
            <SourceCard title="Currently recruiting" description="Start with the employer's own vacancies page. CharityJob and public executive-recruiter listings are useful for charities; LinkedIn Jobs covers wider sectors but may need a free login. Confirm the exact role and that applications are still open.">
              <ExternalLink href="https://www.charityjob.co.uk/chief-executive-jobs">CharityJob CEO vacancies</ExternalLink>
              <ExternalLink href="https://www.peridotpartners.co.uk/jobs/">Peridot current roles</ExternalLink>
              {roleQuery ? <>
                <ExternalLink href={sourceSearchLink("linkedin.com/jobs/view", `(${roleQuery}) UK`)}>Selected roles: LinkedIn search</ExternalLink>
                <ExternalLink href={sourceSearchLink("charityjob.co.uk/jobs", `(${roleQuery})`)}>Selected roles: CharityJob search</ExternalLink>
              </> : <p className="text-xs">Select at least one role for role-specific search links.</p>}
              {profileAvailable ? <LeadReviewDialog kind="RECRUITMENT" today={asOf} onSaved={onSaved} /> : null}
            </SourceCard>
            <SourceCard title="CEO appointments / post filled" description="Use the organisation's own announcement or attributable organisational news. Distinguish an actual effective appointment from an announcement and future start; a deleted job advert is not proof a post was filled. No personal contact data is collected.">
              <ExternalLink href={`https://www.google.com/search?${new URLSearchParams({ q: '"chief executive" (appointed OR appointment) UK organisation news' })}`}>Organisation announcement search</ExternalLink>
              {profileAvailable ? <LeadReviewDialog kind="CEO_APPOINTMENT" today={asOf} onSaved={onSaved} /> : null}
            </SourceCard>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Window: {range.from} to {range.to}. External search engines may use indexing dates, so check the actual original advert / appointment / announcement date yourself. Generic IT jobs are not automatically classified as CTO, CIO or AI. Guardian Jobs has closed and is not a live source.</p>
        </Section>
      ) : null}

      {tab === "TENDER" ? (
        <Section title="Managed IT and cyber-security public tenders" description="Live on-demand Find a Tender retrieval, plus supplementary official source links. No key, paid connector, bid submission or background schedule.">
          <div className="mb-4 flex flex-wrap gap-4">{["Managed IT services", "Cyber security"].map((topic) => <label key={topic} className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-primary" disabled={pending} checked={tenderTopics.includes(topic)} onChange={(e) => {
              setTenderTopics((previous) => e.target.checked ? [...previous, topic] : previous.filter((t) => t !== topic));
              setTenderResult(null); setTenders([]); setTenderError(null);
            }} />{topic}
          </label>)}</div>
          <Button disabled={pending || !profileAvailable || !tenderTopics.length} onClick={() => void searchTenders()}>
            {pending ? "Fetching notices..." : "Search / Refresh live tender notices"}
          </Button>
          <p className="my-3 text-xs text-muted-foreground">100 source candidates per explicit request, maximum 500 per search. API update-date filters retrieve candidates; the app then checks each original tender release&apos;s publication date against {range.from} to {range.to} and applies the selected topic keywords. Amendments / tender updates and undated notices are excluded, not labelled new. Keyword matches are candidates, not automatically qualified managed-service contracts.</p>
          {tenderError ? <p role="alert" className="my-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{tenderError}</p> : null}
          {tenderResult ? <div className="my-4 space-y-3">
            <p className="text-sm font-semibold">{tenders.length} matching notices loaded from {tenderResult.scanned} source candidates checked.</p>
            <p className="text-xs text-muted-foreground">Last fetched: {new Date(tenderResult.fetchedAt).toLocaleString("en-GB", { timeZone: "Europe/London" })} (UK time). Original publication window: {tenderResult.range.from} to {tenderResult.range.to}. No total market count is supplied by this API.</p>
            <p className="text-xs text-muted-foreground">This page excluded {tenderResult.excludedUndated} undated, {tenderResult.excludedOutsideWindow} out-of-window and {tenderResult.excludedAmendments} amendment / non-original records.</p>
            {tenderResult.capped ? <p className="text-sm text-amber-800">Candidate coverage capped at 500; more source records exist. Narrow the timeframe. This is not complete UK tender coverage.</p> : tenderResult.next ? <p className="text-xs text-amber-800">Partial coverage: another candidate page is available. Only click to fetch more if needed.</p> : null}
            {tenders.length ? <div className="grid gap-3 lg:grid-cols-2">{tenders.map((notice) =>
              <TenderCard key={notice.id} notice={notice} today={asOf} fetchedAt={tenderResult.fetchedAt} onSaved={onSaved} />)}</div>
              : <EmptyState>No topic/publication-date matches in the candidates checked. This is not proof that no UK tenders exist.</EmptyState>}
            {tenderResult.next ? <Button variant="outline" disabled={pending} onClick={() => void searchTenders(true)}>Check next 100 candidates</Button> : null}
            <p className="text-xs text-muted-foreground">Source: Find a Tender / Cabinet Office. Contains public-sector information licensed under the <a className="underline" href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noopener noreferrer">Open Government Licence v3.0</a>. No contact/person records are retained.</p>
          </div> : null}
          <div className="flex flex-wrap gap-2">
            <ExternalLink href="https://www.find-tender.service.gov.uk/Search">Find a Tender</ExternalLink>
            <ExternalLink href="https://www.contractsfinder.service.gov.uk/Search">Contracts Finder</ExternalLink>
            <ExternalLink href="https://www.publiccontractsscotland.gov.uk/Search/Search_MainPage.aspx">Public Contracts Scotland</ExternalLink>
            <ExternalLink href="https://www.sell2wales.gov.wales/Search/Search_MainPage.aspx">Sell2Wales</ExternalLink>
            <ExternalLink href="https://etendersni.gov.uk/epps/prepareAdvancedSearch.do?type=cftFTS">eTendersNI</ExternalLink>
          </div>
          {tenderQuery ? <div className="mt-3 flex flex-wrap gap-2">
            <ExternalLink href={sourceSearchLink("find-tender.service.gov.uk/Notice", `(${tenderQuery})`)}>Selected topics: Find a Tender search</ExternalLink>
            <ExternalLink href={sourceSearchLink("contractsfinder.service.gov.uk/Notice", `(${tenderQuery})`)}>Selected topics: Contracts Finder search</ExternalLink>
          </div> : null}
          <p className="my-4 text-xs text-muted-foreground">Supplementary external links require manual filtering; only Find a Tender is retrieved automatically here. Check scope: hardware supply is not necessarily managed IT, and physical security is not cyber security. Distinguish open notices, prior information, awards and closed opportunities; confirm deadline time and published currency/value on source.</p>
          {profileAvailable ? <LeadReviewDialog kind="TENDER" today={asOf} onSaved={onSaved} /> : null}
        </Section>
      ) : null}

      <Section title="Available and saved leads" description="Actual records loaded on demand plus the most recent 100 saved reviews for this staff profile. All leads is this displayed dataset, not simultaneous scraping or a unique UK organisation count. Matching source identifiers are deduplicated.">
        <Field label="Lead type (actual available / saved dataset)" className="mb-4 max-w-sm">
          <NativeSelect value={reviewType} onChange={(e) => setReviewType(e.target.value)} options={[
            { value: "ALL", label: "All leads" }, { value: "COMPANY", label: "New companies" },
            { value: "CHARITY", label: "New charities" }, { value: "RECRUITMENT", label: "Recruitment" },
            { value: "CEO_APPOINTMENT", label: "CEO appointments" }, { value: "TENDER", label: "Public tenders" },
          ]} />
        </Field>
        <label className="mb-4 flex items-center gap-2 text-xs text-muted-foreground">
          <input type="checkbox" className="accent-primary" checked={showAllReviews} onChange={(e) => setShowAllReviews(e.target.checked)} />
          Also show undated / out-of-window / future reviews (not matches for the selected timeframe)
        </label>
        <div className="mb-3 grid gap-3 lg:grid-cols-2">{availableCompanies.map((company) => <article key={company.companyNumber} className="space-y-2 rounded-xl border bg-white p-4">
          <h3 className="font-semibold text-navy">{company.name}</h3>
          <p className="text-xs">New company / Companies House {company.companyNumber}</p>
          <p className="text-xs">Incorporated: {company.incorporatedOn}; status: {company.status}</p>
          <p className="text-xs">Employees: {headcountLabel(reviewMap.get(`COMPANY:${company.companyNumber}`))}</p>
          <ExternalLink href={company.sourceUrl}>Official company source</ExternalLink>
        </article>)}
          {availableTenders.map((notice) => <TenderCard key={notice.id} notice={notice} today={asOf} fetchedAt={tenderResult?.fetchedAt ?? ""} onSaved={onSaved} />)}
        </div>
        {separateReviews.length ? <div className="grid gap-3 lg:grid-cols-2">{separateReviews.map((review) => <article key={review.recordKey} className="space-y-2 rounded-xl border bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-semibold text-navy">{review.organisationName}</h3><Pill>{review.sourceKind.replaceAll("_", " ").toLowerCase()}</Pill></div>
          {review.title ? <p className="text-sm">{review.title}</p> : null}
          <p className="text-xs">{review.dateBasis.replaceAll("_", " ").toLowerCase()}: {review.eventDate ?? "Unknown / undated"}</p>
          {!dateInLeadRange(review.eventDate, range) ? <p className="text-xs text-amber-800">Not a match for the selected dated window.</p> : null}
          <p className="text-xs font-medium">{reviewStatus(review, asOf)}</p>
          {review.role ? <p className="text-xs">Role: {LEAD_ROLES.find((r) => r.value === review.role)?.label}</p> : null}
          {review.companyNumber ? <p className="text-xs">Company number: {review.companyNumber}</p> : null}
          {review.reference ? <p className="text-xs">Source reference: {review.jurisdiction ? `${review.jurisdiction}: ` : ""}{review.reference}</p> : null}
          {review.purposes ? <p className="text-xs">{review.purposes}</p> : null}
          {review.sourceKind === "COMPANY" ? <p className="text-xs">Employees: {headcountLabel(review)}</p> : null}
          {review.deadlineDate ? <p className="text-xs">Closing date: {review.deadlineDate}; check source time / timezone.</p> : null}
          {review.publishedValue ? <p className="text-xs">Published value: {review.publishedValue}</p> : review.sourceKind === "TENDER" ? <p className="text-xs">Published value: Unknown</p> : null}
          <p className="text-xs text-muted-foreground">Source checked: {review.checkedOn ?? "Unknown"}; manual review, not automatic verification.</p>
          <div className="flex flex-wrap gap-2">{review.sourceUrl ? <ExternalLink href={review.sourceUrl}>User-reviewed source</ExternalLink> : null}
            {profileAvailable ? <LeadReviewDialog kind={review.sourceKind} today={asOf} saved={review} onSaved={onSaved} /> : null}
            <a href={`/lead-finder/commercial?key=${encodeURIComponent(review.recordKey)}`} className="text-sm font-semibold underline">Commercial figures / convert</a>
          </div>
        </article>)}</div> : !availableCompanies.length && !availableTenders.length ? <EmptyState>No available / saved records match this type and dated window. Search an available source above; this does not mean no organisations or opportunities exist.</EmptyState> : null}
      </Section>
    </div>
  );
}

function TenderCard({ notice, today, fetchedAt, onSaved }: {
  notice: TenderNotice; today: string; fetchedAt: string; onSaved: (review: SavedLeadReview) => void;
}) {
  const suggested: SavedLeadReview = {
    recordKey: "", sourceKind: "TENDER", organisationName: notice.buyer, companyNumber: null,
    title: notice.title, role: null, reference: notice.id, jurisdiction: null, purposes: null,
    eventDate: notice.publishedOn, dateBasis: "PUBLICATION", effectiveDate: null,
    sourceUrl: notice.sourceUrl, checkedOn: today, status: notice.status, deadlineDate: notice.deadlineDate,
    publishedValue: notice.value, headcountKind: "UNKNOWN", headcountMin: null, headcountMax: null, updatedAt: fetchedAt,
  };
  return <article className="space-y-2 rounded-xl border bg-white p-4">
    <h3 className="font-semibold text-navy">{notice.title}</h3>
    <p className="text-sm">{notice.buyer}</p>
    <p className="text-xs">Original tender notice {notice.id} / published {notice.publishedOn}</p>
    <Pill tone={notice.status === "OPEN" ? "good" : "neutral"}>{notice.status.toLowerCase().replaceAll("_", " ")}</Pill>
    <p className="text-xs">Deadline: {notice.deadlineTimestamp ?? notice.deadlineDate ?? "Not published; recheck source"}</p>
    <p className="text-xs">Published value: {notice.value ?? "Not published"}</p>
    <p className="text-xs text-muted-foreground">{notice.matchedTopics.join(", ")}: keyword-matched candidate; verify scope and current status.</p>
    <div className="flex flex-wrap gap-2"><ExternalLink href={notice.sourceUrl}>Official tender notice</ExternalLink>
      <LeadReviewDialog kind="TENDER" today={today} suggested={suggested} onSaved={onSaved} />
    </div>
  </article>;
}

function SourceCard({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return <div className="space-y-3 rounded-xl border bg-ice/40 p-4">
    <h3 className="font-semibold text-navy">{title}</h3><p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>;
}
