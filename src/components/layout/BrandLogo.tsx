interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  align?: "left" | "center";
  subtitle?: string | false;
  tone?: "light" | "dark";
}

export function BrandLogo({
  size = "md",
  align = "left",
  subtitle = "Bangkok MSP",
  tone = "light",
}: BrandLogoProps) {
  const wordmarkClass =
    size === "lg"
      ? "text-2xl"
      : size === "sm"
        ? "text-base"
        : "text-lg";

  const alignClass =
    align === "center" ? "items-center text-center" : "items-start text-left";

  const isDark = tone === "dark";

  return (
    <div className={`inline-flex flex-col ${alignClass} select-none`}>
      <span
        className={`${wordmarkClass} font-bold tracking-[-0.03em] leading-none ${
          isDark ? "text-white" : "text-slate-900"
        }`}
      >
        BMSP ITAM
      </span>
      {subtitle !== false && (
        <span
          className={`mt-1.5 text-[10px] font-medium uppercase tracking-[0.16em] leading-none ${
            isDark ? "text-slate-400" : "text-slate-400"
          }`}
        >
          {subtitle}
        </span>
      )}
    </div>
  );
}
