function clean(value: string | null | undefined) {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

export function buildProjectLineTitle(title: string, detail?: string | null) {
  const base = clean(title) || "Untitled item";
  const suffix = clean(detail);
  if (!suffix || base.toLowerCase().includes(suffix.toLowerCase())) return base;
  return `${base} - ${suffix}`;
}
