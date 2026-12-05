export function ExternalServiceAssessment({
  title,
  description,
  source,
}: {
  title: string;
  description: string;
  source: string;
}) {
  return (
    <div className="space-y-5">
      <div className="rounded-[30px] bg-[#071A3F] p-7 text-white shadow-2xl">
        <p className="text-xs font-black uppercase tracking-[0.24em] text-cyan-300">Fractional C-Suite service</p>
        <h1 className="mt-2 font-heading text-3xl font-black">{title}</h1>
        <p className="mt-3 max-w-4xl text-sm leading-6 text-slate-300">{description}</p>
      </div>
      <iframe
        src={source}
        title={title}
        className="block h-[calc(100vh-230px)] min-h-[760px] w-full rounded-[28px] border border-slate-200 bg-white shadow-xl"
        allow="clipboard-read; clipboard-write"
      />
    </div>
  );
}
