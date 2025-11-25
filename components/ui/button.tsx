import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2",
  {
    variants: {
      variant: {
        primary: "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] hover:opacity-90",
        secondary: "bg-[var(--btn-secondary-bg)] text-[var(--btn-secondary-text)] hover:opacity-90",
        ghost: "bg-transparent text-[var(--btn-ghost-text)] hover:bg-black/5 dark:hover:bg-white/10",
        outline: "border border-[var(--btn-outline-border)] text-[var(--btn-outline-text)] hover:bg-black/5 dark:hover:bg-white/10",
        destructive: "bg-[var(--btn-danger-bg)] text-[var(--btn-danger-text)] hover:opacity-90",
        link: "text-[var(--btn-primary-bg)] underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-[var(--btn-height-sm)] px-3 text-sm",
        md: "h-[var(--btn-height-md)] px-4 text-sm",
        lg: "h-[var(--btn-height-lg)] px-5 text-base",
        icon: "size-9",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
