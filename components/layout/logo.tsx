import Image from "next/image";

/** Unleashed brand mark (shield + wordmark + tagline), trimmed to its true ~4.6:1 aspect ratio. */
export function Logo({
  className,
  tone = "white",
}: {
  className?: string;
  tone?: "white" | "navy";
}) {
  return (
    <Image
      src="/unleashed-logo-white.png"
      alt="Unleashed"
      width={1822}
      height={397}
      className={className ?? "h-8 w-auto"}
      style={tone === "navy" ? {
        filter: "brightness(0) saturate(100%) invert(12%) sepia(43%) saturate(2656%) hue-rotate(191deg) brightness(87%) contrast(106%)",
      } : undefined}
      priority
    />
  );
}
