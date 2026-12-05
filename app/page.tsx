import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/layout/logo";

const SERVICES = [
  {
    eyebrow: "Technology and AI",
    title: "Fractional CTO",
    tone: "bg-brand-cyan text-navy",
    items: ["Client Inventory: compute, servers, network, cyber, software", "AI Copilot Adoption", "AI Data Readiness", "Backup and Business Continuity", "MSP / IT Services Evaluation"],
  },
  {
    eyebrow: "Security and risk",
    title: "Fractional CISO",
    tone: "bg-brand-purple text-white",
    items: ["CTO Foundations", "Cyber Essentials and Cyber Essentials Plus", "ISO 27001 gap analysis", "M365 tenancy hardening", "Core IT policy"],
  },
  {
    eyebrow: "Operational support",
    title: "Managed IT",
    tone: "bg-brand-pink text-white",
    items: ["Current services and providers", "Microsoft and Google licensing", "Product consolidation", "Service reporting: Defender, Acronis, CyberSmart, HaloPSA"],
  },
];

const STEPS = [
  { n: "01", title: "Know the client", text: "One record per client: details, contacts, the services they already have, who provides them, and their licences.", bar: "bg-brand-cyan" },
  { n: "02", title: "Assess", text: "Run the inventory and CTO/CISO workshops. Every finding is flagged against the same rules.", bar: "bg-brand-purple" },
  { n: "03", title: "Find opportunities", text: "Flags and service gaps become pipeline: Flagged → Live project → Quoting → Forecast → Won.", bar: "bg-brand-pink" },
  { n: "04", title: "Report", text: "Live security, backup, compliance and service-desk health per client, plus roadmaps and board-ready reports.", bar: "bg-brand-cyan" },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-white text-navy">
      <section className="relative overflow-hidden bg-navy text-white">
        <div className="pointer-events-none absolute -right-32 -bottom-48 size-[34rem] rounded-full bg-brand-purple" aria-hidden />
        <div className="pointer-events-none absolute right-[30%] top-24 size-24 rounded-full bg-brand-pink" aria-hidden />
        <div className="pointer-events-none absolute right-16 top-10 size-10 rounded-full bg-brand-cyan" aria-hidden />
        <div className="relative mx-auto max-w-7xl px-6 pt-10 pb-20 lg:px-10 lg:pb-28">
          <Logo className="h-auto w-48" />
          <p className="mt-16 text-xs font-black uppercase tracking-[0.32em] text-brand-cyan">Align IQ</p>
          <h1 className="mt-5 max-w-4xl text-5xl font-black leading-[0.98] tracking-[-0.04em] sm:text-6xl lg:text-7xl">
            Every client.
            <br />
            Every service.
            <br />
            <span className="text-brand-cyan">One connected view.</span>
          </h1>
          <p className="mt-7 max-w-2xl text-lg leading-8 text-white/80">
            Manage each account, see what they have and what they need, turn findings into pipeline, and report on
            their security, backup and service desk without leaving the client.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              href="/clients"
              className="inline-flex h-14 items-center gap-3 rounded-full bg-brand-cyan px-8 text-base font-black text-navy shadow-[0_18px_40px_-12px_rgba(18,199,233,0.7)] transition hover:bg-white"
            >
              Enter Align IQ <ArrowRight className="size-5" />
            </Link>
            <span className="text-sm text-white/60">Fractional CTO · Fractional CISO · Managed IT</span>
          </div>
        </div>
        <div className="brand-stripe h-1.5" />
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16 lg:px-10">
        <p className="text-xs font-black uppercase tracking-[0.28em] text-brand-purple">What&apos;s inside</p>
        <h2 className="mt-2 text-3xl font-black tracking-tight lg:text-4xl">Three services. One connected team.</h2>
        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          {SERVICES.map((s) => (
            <div key={s.title} className={`flex flex-col rounded-3xl p-7 ${s.tone}`}>
              <p className="text-[11px] font-black uppercase tracking-[0.22em] opacity-80">{s.eyebrow}</p>
              <h3 className="mt-2 text-3xl font-black">{s.title}</h3>
              <ul className="mt-5 space-y-2 text-sm font-semibold">
                {s.items.map((i) => (
                  <li key={i} className="flex gap-2">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-current" />
                    {i}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-5 rounded-2xl bg-navy px-6 py-4 text-sm font-bold text-white">
          Everything is driven by the client: open an account and every assessment, project, opportunity and report is right there.
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-16 lg:px-10">
        <p className="text-xs font-black uppercase tracking-[0.28em] text-brand-purple">Our approach</p>
        <h2 className="mt-2 text-3xl font-black tracking-tight lg:text-4xl">Understand. Plan. Act.</h2>
        <div className="mt-8 grid items-end gap-4 md:grid-cols-3">
          {[
            { stage: "Stage 1", title: "Understand", text: "Baseline the client's estate, risks, controls and services.", tone: "bg-brand-cyan text-navy", h: "md:min-h-44" },
            { stage: "Stage 2", title: "Plan", text: "Agree priorities, budgets and the roadmap, with every opportunity tracked.", tone: "bg-brand-purple text-white", h: "md:min-h-56" },
            { stage: "Stage 3", title: "Act", text: "Deliver projects, prove progress with live service reporting.", tone: "bg-brand-pink text-white", h: "md:min-h-68" },
          ].map((s) => (
            <div key={s.title} className={`flex flex-col justify-end rounded-3xl p-6 ${s.tone} ${s.h}`}>
              <p className="text-[11px] font-black uppercase tracking-[0.22em] opacity-80">{s.stage}</p>
              <h3 className="mt-1 text-3xl font-black">{s.title}</h3>
              <p className="mt-2 text-sm font-semibold opacity-90">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-ice">
        <div className="mx-auto max-w-7xl px-6 py-16 lg:px-10">
          <p className="text-xs font-black uppercase tracking-[0.28em] text-brand-purple">How it works</p>
          <h2 className="mt-2 text-3xl font-black tracking-tight lg:text-4xl">From first conversation to won deal.</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {STEPS.map((s) => (
              <div key={s.n} className="relative rounded-2xl bg-white p-6 pl-8 shadow-[0_18px_50px_-35px_rgba(7,26,63,0.5)]">
                <span className={`absolute inset-y-6 left-0 w-1.5 rounded-r ${s.bar}`} />
                <p className="text-4xl font-black text-brand-slate/30">{s.n}</p>
                <h3 className="mt-2 text-lg font-black">{s.title}</h3>
                <p className="mt-2 text-sm leading-6 text-brand-slate">{s.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-10">
            <Link href="/clients" className="inline-flex items-center gap-2 rounded-full bg-navy px-6 py-3 text-sm font-black text-white transition hover:bg-brand-purple">
              Go to clients <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="bg-navy py-6 text-center text-xs text-white/50">Unleashed · Align IQ · Internal staff tool</footer>
    </main>
  );
}
