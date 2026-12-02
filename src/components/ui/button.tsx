import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { sfx, soundSequence } from "@/lib/sfx";

const buttonVariants = cva(
  "paper-button inline-flex items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "paper-primary",
        primary: "paper-primary",
        soft: "paper-soft",
        destructive: "paper-danger",
        danger: "paper-danger",
        outline: "paper-outline",
        secondary: "paper-soft",
        ghost: "paper-ghost",
        bare: "paper-bare",
        link: "paper-link",
      },
      size: {
        default: "paper-sm",
        sm: "paper-sm",
        lg: "paper-lg",
        icon: "paper-icon",
        bare: "",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, onClick, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props}
        onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
          const before = soundSequence();
          onClick?.(event);
          if (!event.defaultPrevented && before === soundSequence()) sfx.tap();
        }} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
