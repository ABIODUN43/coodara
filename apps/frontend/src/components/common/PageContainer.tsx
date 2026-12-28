import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type PageContainerVariant = "default" | "wide" | "full" | "narrow";

interface PageContainerProps {
  children: ReactNode;
  variant?: PageContainerVariant;
  className?: string;
  header?: ReactNode;
  title?: string;
  description?: string;
  actions?: ReactNode;
  breadcrumbs?: ReactNode;
}

const variantMaxWidth: Record<PageContainerVariant, string> = {
  default: "max-w-[1280px] mx-auto px-4 sm:px-6",
  wide: "max-w-[1440px] mx-auto px-4 sm:px-6",
  full: "w-full px-4 sm:px-6",
  narrow: "max-w-[1040px] mx-auto px-4 sm:px-6",
};

export function PageContainer({
  children,
  variant = "default",
  className,
  header,
  title,
  description,
  actions,
  breadcrumbs,
}: PageContainerProps) {
  const hasCustomHeader = Boolean(header || title || actions || breadcrumbs);

  return (
    <div className={cn("w-full py-5 pb-14 sm:py-6", variantMaxWidth[variant], className)}>
      {hasCustomHeader && (
        <div className="mb-6 space-y-2.5">
          {breadcrumbs && (
            <div className="text-[12px] text-[var(--cd-ink-soft)]">{breadcrumbs}</div>
          )}

          {header ? (
            header
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                {title && (
                  <h1 className="text-[20px] font-semibold leading-[28px] tracking-[-0.02em] text-[var(--cd-ink)]">
                    {title}
                  </h1>
                )}
                {description && (
                  <p className="mt-1 max-w-2xl text-[13px] leading-[20px] text-[var(--cd-ink-soft)]">
                    {description}
                  </p>
                )}
              </div>
              {actions && (
                <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
              )}
            </div>
          )}
        </div>
      )}

      {children}
    </div>
  );
}

export function PageSection({
  title,
  description,
  actions,
  children,
  className,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("mt-8 first:mt-0 space-y-3", className)}>
      {(title || actions) && (
        <div className="flex flex-col gap-2 pb-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {title && (
              <h2 className="text-[15px] font-semibold leading-[22px] tracking-[-0.01em] text-[var(--cd-ink)]">
                {title}
              </h2>
            )}
            {description && (
              <p className="mt-0.5 text-[12px] leading-[18px] text-[var(--cd-ink-soft)]">
                {description}
              </p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
