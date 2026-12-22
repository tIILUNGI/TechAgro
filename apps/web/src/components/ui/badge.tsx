import { cn } from "@/lib/utils";

type Tone = "green" | "gold" | "muted" | "danger";

const tones: Record<Tone, string> = {
  green: "bg-[#e7f1ea] text-[#1f5f3a] border-[#cfe2d6]",
  gold: "bg-[#fbf4df] text-[#8a6718] border-[#efe2b2]",
  muted: "bg-[#f3f5f2] text-[#5f6f66] border-[#dfe7e1]",
  danger: "bg-[#fbefed] text-[#a14538] border-[#f0d6d2]",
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
        "inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
