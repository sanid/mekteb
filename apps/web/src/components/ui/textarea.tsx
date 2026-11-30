import * as React from "react"

import { cn } from "@/lib/utils"
import { controlClassName } from "@/components/ui/input"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(controlClassName, className)}
      {...props}
    />
  )
}

export { Textarea }
