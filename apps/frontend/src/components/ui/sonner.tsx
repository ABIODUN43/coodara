import { useTheme } from "next-themes";
import { Toaster as Sonner, type ToasterProps } from "sonner";
import {
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  OctagonXIcon,
  Loader2Icon,
} from "lucide-react";

const Toaster = ({ ...props }: ToasterProps) => {
  const { resolvedTheme = "light" } = useTheme();

  return (
    <Sonner
      theme={resolvedTheme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4 text-[var(--cd-good)]" />,
        info: <InfoIcon className="size-4 text-[var(--cd-info)]" />,
        warning: <TriangleAlertIcon className="size-4 text-[var(--cd-warn)]" />,
        error: <OctagonXIcon className="size-4 text-[var(--cd-risk)]" />,
        loading: <Loader2Icon className="size-4 animate-spin text-[var(--cd-accent)]" />,
      }}
      style={
        {
          "--normal-bg": "var(--cd-surface-elevated)",
          "--normal-text": "var(--cd-ink)",
          "--normal-border": "var(--cd-border)",
          "--border-radius": "var(--radius-md)",
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
