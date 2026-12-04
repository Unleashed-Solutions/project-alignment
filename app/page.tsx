import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/layout/logo";

const SERVICE_OVERVIEW = [
  {
    title: "Fractional CTO Services",
    description:
      "Run the Core IT and Cyber Audit across data infrastructure, networks, client compute, software and cyber controls. Extend the audit with AI Copilot adoption, AI data readiness, backup and business continuity, and MSP or IT supplier evaluation.",
  },
  {
    title: "Fractional CISO",
    description:
      "Assess CTO best-practice maturity, the complete Cyber Essentials readiness position, Cyber Essentials Plus alignment, ISO 27001 gaps, Microsoft 365 tenancy hardening, Brilliant Basics, backup and disaster recovery, and core IT policy requirements.",
  },
  {
    title: "Project Consolidation",
    description:
      "Translate findings into Microsoft and Acronis solution workstreams, keeping technical evidence, commercial scope and delivery requirements aligned.",
  },
  {
    title: "Strategic Planning",
    description:
      "Bring every flagged item into a prioritised project portfolio, budget view and phased roadmap so immediate risk, twelve-month improvement and longer-term investment remain visible.",
  },
  {
    title: "Reporting",
    description:
      "Create detailed single-client, parent-account and multi-client reports from the central Report Centre.",
  },
  {
    title: "Edge Cases",
    description:
      "Capture migration readiness and other specialist requirements that sit outside the standard audit, assurance and project-delivery workflows.",
  },
];

export default function LandingPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[linear-gradient(135deg,#ebf8ff_0%,#ffffff_42%,#f5efff_72%,#fff0f8_100%)] text-[#071A3F]">
      <div className="absolute inset-x-0 top-0 h-2 bg-[linear-gradient(90deg,#00D4FF_0%,#7E3AED_52%,#FF2AA0_100%)]" />
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-28 top-16 h-[28rem] w-[28rem] rounded-full bg-[#00D4FF]/25 blur-3xl" />
        <div className="absolute -right-20 top-0 h-[34rem] w-[34rem] rounded-full bg-[#7E3AED]/20 blur-3xl" />
        <div className="absolute bottom-[-8rem] left-[42%] h-[28rem] w-[28rem] rounded-full bg-[#FF2AA0]/16 blur-3xl" />
        <div className="absolute right-[12%] top-44 h-28 w-28 rotate-12 rounded-[2rem] border border-[#7E3AED]/15 bg-white/40 backdrop-blur-xl" />
      </div>

      <div className="relative mx-auto max-w-7xl px-6 py-10 lg:px-10 lg:py-14">
        <Logo className="h-auto w-56 drop-shadow-[0_8px_20px_rgba(7,26,63,0.16)]" tone="navy" />

        <div className="mt-14 max-w-5xl">
          <p className="inline-flex rounded-full border border-[#00A9D6]/20 bg-white/75 px-4 py-2 text-xs font-black uppercase tracking-[0.3em] text-[#075985] shadow-sm backdrop-blur">
            Project Alignment
          </p>
          <h1 className="mt-6 bg-[linear-gradient(100deg,#071A3F_0%,#0A5CAE_38%,#7E3AED_68%,#D71583_100%)] bg-clip-text font-heading text-5xl font-black tracking-[-0.05em] text-transparent sm:text-6xl lg:text-7xl">
            Unleashed Fractional C-Suite Services Hub
          </h1>
          <p className="mt-6 max-w-4xl text-lg font-semibold leading-8 text-slate-700">
            One operational workspace for technology audit, cyber assurance, strategic planning,
            project consolidation and executive reporting across Parent and Client customer accounts.
          </p>
        </div>

        <div className="mt-16 border-y border-[#071A3F]/12 bg-white/35 backdrop-blur-sm">
          {SERVICE_OVERVIEW.map((service, index) => (
            <section
              key={service.title}
              className="grid gap-3 border-b border-[#071A3F]/10 px-2 py-7 last:border-b-0 md:grid-cols-[280px_minmax(0,1fr)] md:gap-10"
            >
              <div className="flex items-start gap-4">
                <span className="mt-1 text-xs font-black text-[#D71583]">{String(index + 1).padStart(2, "0")}</span>
                <h2 className="font-heading text-2xl font-black tracking-[-0.03em] text-[#071A3F]">{service.title}</h2>
              </div>
              <p className="max-w-4xl text-base font-medium leading-7 text-slate-700">{service.description}</p>
            </section>
          ))}
        </div>

        <div className="flex flex-col items-start gap-4 py-12 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-2xl text-sm font-semibold leading-6 text-slate-600">
            Enter the live hub to choose a Parent, select all Clients or one customer,
            complete assessments, manage projects and generate reports.
          </p>
          <Link
            href="/home"
            className="inline-flex h-14 shrink-0 items-center gap-3 rounded-2xl bg-[#071A3F] px-7 text-base font-black text-white shadow-[0_20px_50px_rgba(126,58,237,0.28)] ring-4 ring-[#00D4FF]/20 transition hover:-translate-y-0.5 hover:bg-[#0A5CAE]"
          >
            Click here to enter the hub
            <ArrowRight className="size-5" />
          </Link>
        </div>
      </div>
    </main>
  );
}
