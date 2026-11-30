import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

/**
 * The one look for text-like form controls: `Input`, `Textarea`, and the
 * native `<select>`s that still use `selectCls` from `@/components/FormField`.
 * Pass overrides through `className`; `cn()` resolves conflicts.
 */
export const controlClassName = cn(
  "w-full rounded-lg border border-card-border bg-background",
  "px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted",
  "transition-colors focus:border-accent focus:outline-none",
  "focus:ring-3 focus:ring-accent/20",
  "aria-invalid:border-danger aria-invalid:ring-danger/20",
  "disabled:cursor-not-allowed disabled:opacity-50",
)

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(controlClassName, className)}
      {...props}
    />
  )
}

export { Input }
