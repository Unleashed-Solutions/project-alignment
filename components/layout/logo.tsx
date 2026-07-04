import Image from "next/image";

/** Unleashed brand mark. The source asset is white, so it belongs on a dark-blue (or other dark) background. */
export function Logo({ className }: { className?: string }) {
  return (
    <Image
      src="/unleashed-logo-white.png"
      alt="Unleashed"
      width={160}
      height={36}
      className={className ?? "h-8 w-auto"}
      priority
    />
  );
}
