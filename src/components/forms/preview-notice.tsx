import * as React from "react";
import { Alert } from "@/components/ui/alert";

/**
 * Shown after a valid submission while forms are not connected. It must never imply that
 * anything was sent, saved or paid. Takes focus so keyboard and screen-reader users land
 * on the notice instead of losing focus when the form unmounts.
 */
export function PreviewNotice({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className="motion-safe:animate-in motion-safe:fade-in-0 focus-visible:ring-warning focus-visible:ring-offset-ivory rounded-md motion-safe:duration-200 focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:outline-none"
    >
      <Alert tone="warning" title="Preview only: nothing was sent">
        {children}
      </Alert>
    </div>
  );
}
