import { proposalChunks, proposalSellTotals, type NativeProposal } from "@/lib/proposal";
import { penceInput, quantityInput } from "@/lib/commercial";

const money = (value: number | null) => value === null ? "Not provided" : `GBP ${penceInput(value)}`;
export function ProposalView({ data }: { data: NativeProposal }) {
  const totals = proposalSellTotals(data.quote);
  const section = (heading: string, body: string) => <section className="space-y-3 border-t pt-5"><h2 className="text-xl font-bold">{heading}</h2><p className="whitespace-pre-wrap text-sm leading-6">{body || "Not provided"}</p></section>;
  return <div className="space-y-6">
    {section("Who are Unleashed", data.who)}
    {section("What we heard", data.heard)}
    <section className="space-y-3 border-t pt-5"><h2 className="text-xl font-bold">Our services</h2>{data.ourServices.map((text, index) => <div key={index}><h3 className="font-semibold">{["Fractional CTO", "Fractional CISO", "Managed IT Support"][index]}</h3><p className="whitespace-pre-wrap text-sm leading-6">{text}</p></div>)}</section>
    {section("What we recommend", data.recommend)}
    {proposalChunks(data.services, 6).map((pages, index) => <section key={index} aria-label={`Recommended services page ${index + 1}`} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{pages.map((page, slot) => <div key={slot} className="rounded-xl border p-4"><p className="text-xs font-semibold">Service {index * 6 + slot + 1}</p><h3 className="mt-2 font-bold">{page.title}</h3>{data.quote && page.quoteIndex === null ? <p className="mt-2 text-xs font-semibold">Not in selected quote / totals</p> : null}</div>)}</section>)}
    <section className="space-y-3 border-t pt-5"><h2 className="text-xl font-bold">Pricing</h2>
      <p className="text-xs">Client SELL figures only. Contract term: {data.quote?.termMonths ?? "Not provided"} months. No internal cost / GP is included.</p>
      {data.quote ? <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{["Selected service", "Basis", "Quantity", "Unit SELL"].map(label => <th key={label} className="p-2">{label}</th>)}</tr></thead><tbody>{data.quote.rows.map(row => <tr key={row.index} className="border-t"><td className="p-2">{data.services.find(page => page.quoteIndex === row.index)?.title}</td><td className="p-2">{row.billing ?? "Not provided"}</td><td className="p-2">{quantityInput(row.quantityMilli) || "Not provided"}</td><td className="p-2">{money(row.unitSellPence)}</td></tr>)}</tbody></table></div> : <p className="text-sm">No official quote selected. Pricing remains unset; add any manually supplied customer figures in the client pricing note.</p>}
      <p className="text-sm">Monthly SELL {money(totals.monthly)} / One-off SELL {money(totals.upfront)} / Whole-contract SELL {money(totals.term)}</p>
      {data.pricingNote ? <p className="whitespace-pre-wrap text-sm">{data.pricingNote}</p> : null}
      {data.quote ? <p className="text-xs text-muted-foreground">Retained official quote snapshot {data.quote.id}, revision {data.quote.revision}; only explicitly selected items are included.</p> : null}
    </section>
    <section className="space-y-5 border-t pt-5"><h2 className="text-xl font-bold">Your recommended services explained</h2>{data.services.map((page, index) => <section key={index} className="space-y-2 rounded-xl border p-4"><h3 className="font-bold">{page.title}</h3>{Object.entries(page.fields).filter(([, text]) => text.trim()).map(([key, text]) => <p key={key} className="whitespace-pre-wrap text-sm leading-6">{text}</p>)}</section>)}</section>
    {data.additional.length ? <section className="space-y-5 border-t pt-5"><h2 className="text-xl font-bold">Additional services</h2><p className="text-sm font-semibold">Optional only: not included in selected quote scope or totals.</p>{data.additional.map((page, index) => <section key={index} className="space-y-2 rounded-xl border p-4"><h3 className="font-bold">{page.title}</h3>{Object.entries(page.fields).filter(([, text]) => text.trim()).map(([key, text]) => <p key={key} className="whitespace-pre-wrap text-sm leading-6">{text}</p>)}</section>)}</section> : null}
  </div>;
}
