import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-accent text-accent-foreground",
        secondary: "border-transparent bg-secondary/10 text-secondary",
        outline: "border-border bg-surface text-foreground",
        muted: "border-border bg-muted text-muted-foreground",
        dark: "border-transparent bg-[#141413] text-[#F8F7F4]",
        studio:
          "border-[#262932] bg-[#1E2129] text-[#F4F5F7]",
        studioAccent:
          "border-[#FF4D2D]/30 bg-[#FF4D2D]/15 text-[#FF7A63]",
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
