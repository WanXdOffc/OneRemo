import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#E6FF2A] bg-[#E6FF2A] text-[#07080A]",
        secondary:
          "border-emerald-500/35 bg-emerald-500/10 text-emerald-300",
        outline:
          "border-white/[0.12] bg-[#0F1115] text-[#D7DAE2]",
        muted:
          "border-white/[0.08] bg-[#14171E] text-[#8A909E]",
        dark:
          "border-white/[0.1] bg-[#07080A] text-[#F4F5F7]",
        studio:
          "border-white/[0.1] bg-[#14171E] text-[#D7DAE2]",
        studioAccent:
          "border-[#E6FF2A]/35 bg-[#E6FF2A]/10 text-[#E6FF2A]",
      },
    },
    defaultVariants: {
      variant: "outline",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
