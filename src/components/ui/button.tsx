import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap select-none transition-[background-color,color,box-shadow,translate,scale,filter] duration-200 ease-out-quint outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:not-aria-[haspopup]:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 aria-invalid:outline-2 aria-invalid:outline-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[var(--shadow-press),var(--shadow-raised)] hover:-translate-y-px hover:bg-primary-strong hover:shadow-[var(--shadow-press),var(--shadow-lift)] active:shadow-none",
        highlight:
          "bg-highlight text-highlight-foreground shadow-[var(--shadow-press),var(--shadow-raised)] hover:-translate-y-px hover:brightness-105 hover:shadow-[var(--shadow-press),var(--shadow-lift)] active:shadow-none",
        outline:
          "border border-border-strong bg-surface text-foreground shadow-[var(--shadow-raised)] hover:-translate-y-px hover:border-foreground/30 hover:bg-muted hover:shadow-[var(--shadow-lift)] aria-expanded:translate-y-0 aria-expanded:bg-muted",
        secondary: "bg-muted text-foreground hover:bg-border",
        ghost: "text-foreground hover:bg-muted aria-expanded:bg-muted",
        destructive:
          "bg-destructive text-background shadow-[var(--shadow-press),var(--shadow-raised)] hover:brightness-110 focus-visible:outline-destructive active:shadow-none",
        link: "h-auto! px-0! text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary",
      },
      size: {
        default: "h-10 px-4 text-sm",
        xs: "h-7 gap-1 rounded-sm px-2 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-8 gap-1.5 px-3 text-sm [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-12 rounded-lg px-5 text-base",
        icon: "size-10",
        "icon-xs": "size-7 rounded-sm [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-8",
        "icon-lg": "size-12 rounded-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  render,
  nativeButton,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      render={render}
      // A custom `render` element (e.g. a Next <Link>) isn't a native
      // <button>; Base UI needs to know so it can add role/keyboard handling
      // instead of warning about missing button semantics.
      nativeButton={nativeButton ?? render === undefined}
      {...props}
    />
  )
}

export { Button, buttonVariants }
