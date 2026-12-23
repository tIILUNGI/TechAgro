import { cn } from "@/lib/utils";

type Tone = "green" | "gold" | "muted" | "danger";

const tones: Record<Tone, string> = {
  green: "bg-[#A5D66F]/15 text-[#CFEA9A] border-[#A5D66F]/25",
  gold: "bg-amber-400/15 text-amber-200 border-amber-300/25",
  muted: "bg-white/[0.06] text-white/65 border-white/10",
  danger: "bg-red-500/15 text-red-200 border-red-400/25",
};

export function Badge({
  children,
  tone = "muted",
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
