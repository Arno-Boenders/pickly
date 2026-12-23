import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

/** Shared by Input, Textarea and the Select trigger so every field matches. */
const fieldClasses =
  "w-full min-w-0 rounded-md border border-border-strong bg-surface px-3 text-base text-foreground shadow-[inset_0_1px_2px_var(--shadow-edge)] transition-[border-color,box-shadow] duration-200 ease-out-quint outline-none hover:border-foreground/30 focus-visible:border-primary focus-visible:shadow-[0_0_0_4px_color-mix(in_oklch,var(--primary)_20%,transparent)] focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 aria-invalid:border-destructive aria-invalid:shadow-[0_0_0_3px_color-mix(in_oklch,var(--destructive)_18%,transparent)] md:text-sm"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        fieldClasses,
        "h-10 file:mr-3 file:inline-flex file:h-7 file:rounded-sm file:border-0 file:bg-muted file:px-2 file:text-sm file:font-medium file:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export { Input, fieldClasses }
