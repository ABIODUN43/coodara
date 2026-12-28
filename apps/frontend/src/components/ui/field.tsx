import { Field as FieldPrimitive } from "@base-ui/react/field";

import { cn } from "@/lib/utils";

function Field({ className, ...props }: FieldPrimitive.Root.Props) {
  return (
    <FieldPrimitive.Root
      data-slot="field"
      className={cn("flex flex-col gap-1.5", className)}
      {...props}
    />
  );
}

function FieldLabel({
  className,
  required,
  children,
  ...props
}: FieldPrimitive.Label.Props & { required?: boolean }) {
  return (
    <FieldPrimitive.Label
      data-slot="field-label"
      className={cn(
        "inline-flex items-center gap-1 text-[12px] font-medium text-[var(--cd-ink)] leading-tight",
        "data-disabled:opacity-60",
        className,
      )}
      {...props}
    >
      {children}
      {required && (
        <span className="text-[var(--cd-risk)]" aria-hidden="true">
          *
        </span>
      )}
    </FieldPrimitive.Label>
  );
}

function FieldDescription({
  className,
  ...props
}: FieldPrimitive.Description.Props) {
  return (
    <FieldPrimitive.Description
      data-slot="field-description"
      className={cn(
        "text-[11px] leading-snug text-[var(--cd-ink-faint)]",
        className,
      )}
      {...props}
    />
  );
}

function FieldError({
  className,
  ...props
}: FieldPrimitive.Error.Props) {
  return (
    <FieldPrimitive.Error
      data-slot="field-error"
      className={cn(
        "text-[11px] font-medium leading-snug text-[var(--cd-risk)]",
        className,
      )}
      {...props}
    />
  );
}

function FieldControl({ ...props }: FieldPrimitive.Control.Props) {
  return <FieldPrimitive.Control data-slot="field-control" {...props} />;
}

export {
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
};
