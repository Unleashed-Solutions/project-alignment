import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-2xl border border-transparent bg-clip-padding text-sm font-extrabold whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-[linear-gradient(135deg,#8ee8ff,#ffffff)] text-[#06152c] shadow-[0_16px_36px_-20px_rgba(0,215,255,0.9)] hover:-translate-y-0.5 hover:shadow-[0_20px_42px_-20px_rgba(0,215,255,1)]",
        outline:
          "border-white/55 bg-white/85 text-[#06152c] shadow-[0_14px_32px_-24px_rgba(0,0,0,0.7)] hover:-translate-y-0.5 hover:bg-white aria-expanded:bg-white aria-expanded:text-[#06152c] dark:border-white/45 dark:bg-white/85 dark:hover:bg-white",
        secondary:
          "bg-[linear-gradient(135deg,rgba(255,42,160,0.92),rgba(104,80,255,0.94))] text-white shadow-[0_16px_36px_-20px_rgba(255,42,160,0.9)] hover:-translate-y-0.5 aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "text-[#06152c] hover:-translate-y-0.5 hover:bg-white/80 hover:text-[#06152c] aria-expanded:bg-white/80 aria-expanded:text-[#06152c] dark:hover:bg-white/80",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        xs: "h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        icon: "size-8",
        "icon-xs":
          "size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-9",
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
  nativeButton,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      // When `render` overrides the underlying tag (e.g. rendering a Link's
      // <a>), it's not a native <button> - tell Base UI so it doesn't warn
      // and instead applies the correct non-native a11y/keyboard handling.
      nativeButton={nativeButton ?? !props.render}
      {...props}
    />
  )
}

export { Button, buttonVariants }
