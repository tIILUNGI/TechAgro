import * as React from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const variants: Record<Variant, string> = {
  primary:
    "bg-[#9CCC65] text-[#0b2616] font-semibold hover:bg-[#AED97A] focus-visible:ring-[#9CCC65]/50 shadow-[0_8px_20px_rgba(0,0,0,0.18)]",
  secondary:
    "bg-white/[0.06] text-white border border-white/12 hover:bg-white/[0.11] focus-visible:ring-[#A5D66F]/40",
  ghost: "bg-transparent text-white/75 hover:bg-white/[0.07] hover:text-white focus-visible:ring-[#A5D66F]/40",
  danger: "bg-red-500/85 text-white hover:bg-red-500 focus-visible:ring-red-400/50",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-5 text-sm",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
