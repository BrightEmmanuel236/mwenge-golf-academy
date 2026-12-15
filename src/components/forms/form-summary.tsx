import * as React from "react";
import { fieldId, type FormErrors } from "./use-form";

const nonFieldKeys = new Set(["form", "website", "audience", "programSlug"]);

/** Error summary shown above a form after a failed submit. It receives focus (see useForm). */
export function FormSummary({
  errors,
  prefix,
  summaryRef,
}: {
  errors: FormErrors;
  prefix: string;
  summaryRef: React.RefObject<HTMLDivElement | null>;
}) {
  const keys = Object.keys(errors);
  if (keys.length === 0) return null;
  return (
    <div
      ref={summaryRef}
      tabIndex={-1}
      role="alert"
      className="border-danger focus-visible:ring-danger focus-visible:ring-offset-ivory scroll-mt-28 rounded-md border bg-white p-4 text-sm focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:outline-none"
    >
      <p className="text-danger font-semibold">Please fix the following:</p>
      <ul className="mt-2 list-disc pl-5">
        {keys.map((key) => (
          <li key={key}>
            {nonFieldKeys.has(key) ? (
              <span>{errors[key]}</span>
            ) : (
              <a
                className="focus-visible:ring-canopy inline-block rounded-sm py-0.5 underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
                href={`#${fieldId(prefix, key)}`}
              >
                {errors[key]}
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
