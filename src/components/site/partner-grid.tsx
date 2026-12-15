import { safeExternalUrl, trimNonEmpty } from "@/lib/site";
import type { Partner } from "@/lib/content/types";

/** Partners and sponsors. Callers pass only partners whose written permission is on record. */
export function PartnerGrid({
  partners,
  headingLevel: Heading = "h2",
}: {
  partners: Partner[];
  headingLevel?: "h2" | "h3";
}) {
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {partners.map((partner) => {
        const website = safeExternalUrl(partner.website);
        const description = trimNonEmpty(partner.description);
        const logoSrc = trimNonEmpty(partner.logo?.src);
        return (
          <li
            key={partner.name}
            className="border-line flex min-w-0 flex-col gap-3 rounded-md border bg-white p-6"
          >
            {logoSrc ? (
              <img
                src={logoSrc}
                alt={partner.logo?.alt ?? partner.name}
                loading="lazy"
                decoding="async"
                className="h-16 w-auto max-w-full self-start object-contain"
              />
            ) : null}
            <Heading className="text-xl break-words">
              {website ? (
                <a
                  href={website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-canopy focus-visible:ring-canopy focus-visible:ring-offset-white inline-flex min-h-11 items-center rounded-sm underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  {partner.name}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                partner.name
              )}
            </Heading>
            {description ? <p className="text-slate">{description}</p> : null}
          </li>
        );
      })}
    </ul>
  );
}
