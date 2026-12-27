import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm text-xs font-semibold uppercase tracking-[0.06em] transition-all focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E6FF2A] disabled:pointer-events-none disabled:opacity-45",
  {
    variants: {
      variant: {
        default:
          "bg-[#E6FF2A] text-[#07080A] hover:bg-[#D4F018] active:scale-[0.99]",
        secondary:
          "bg-[#F4F5F7] text-[#07080A] hover:bg-white active:scale-[0.99]",
        outline:
          "border border-white/[0.14] bg-transparent text-[#F4F5F7] hover:border-white/35 hover:bg-white/[0.04]",
        ghost:
          "text-[#8A909E] hover:bg-white/[0.05] hover:text-[#F4F5F7]",
        dark:
          "border border-white/[0.1] bg-[#0F1115] text-[#F4F5F7] hover:border-white/25 hover:bg-[#161921]",
        studioOutline:
          "border border-white/[0.12] bg-[#0F1115] text-[#F4F5F7] hover:border-white/30 hover:bg-[#161921]",
        studioGhost:
          "text-[#8A909E] hover:bg-white/[0.05] hover:text-[#F4F5F7]",
        destructive:
          "bg-red-600 text-white hover:bg-red-700",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-[11px]",
        lg: "h-12 px-6 text-xs",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
