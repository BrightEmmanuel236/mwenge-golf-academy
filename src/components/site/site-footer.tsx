import * as React from "react";
import Link from "@/components/app-link";
import { Logo } from "@/components/brand/logo";
import { Container } from "@/components/layout/container";
import {
  footerNav,
  getSocialLinks,
  safeEmail,
  site,
  telHref,
  trimNonEmpty,
  whatsappLink,
} from "@/lib/site";

const footerLinkClass =
  "text-ivory/85 hover:text-gold focus-visible:ring-gold focus-visible:ring-offset-night inline-flex min-h-11 items-center rounded-sm py-1.5 text-[0.9375rem] transition-colors focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:outline-none";

function FooterList({
  title,
  links,
}: {
  title: string;
  links: readonly { label: string; href: string }[];
}) {
  const headingId = React.useId();
  return (
    <nav aria-labelledby={headingId} className="min-w-0">
      <h2 id={headingId} className="text-gold font-sans text-sm font-semibold">
        {title}
      </h2>
      <ul className="mt-4 flex flex-col gap-0.5">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className={footerLinkClass}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function SiteFooter() {
  const email = safeEmail(site.contact.email);
  const phoneRaw = trimNonEmpty(site.contact.phone);
  const phoneLink = phoneRaw ? telHref(phoneRaw) : null;
  const phone = phoneLink ? phoneRaw : null;
  const whatsappRaw = trimNonEmpty(site.contact.whatsapp);
  const whatsappParsed = whatsappRaw ? whatsappLink(whatsappRaw) : null;
  const whatsapp = whatsappParsed?.href ? whatsappParsed : null;
  const address = trimNonEmpty(site.contact.address);
  const socialLinks = getSocialLinks();
  const hasContact = Boolean(email || phone || whatsapp || address);

  return (
    <footer data-surface="dark" className="bg-night text-ivory">
      <Container className="py-16 md:py-20">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="flex min-w-0 max-w-sm flex-col gap-5">
            <Logo surface="dark" sizes="124px" className="h-28 self-start" />
            <p className="text-ivory/85 text-[0.9375rem]">{site.tagline}</p>
          </div>
          <FooterList title="Explore" links={footerNav.explore} />
          <FooterList title="Support" links={footerNav.support} />
          <div className="min-w-0">
            <h2 className="text-gold font-sans text-sm font-semibold">Get in touch</h2>
            <ul className="text-ivory/85 mt-4 flex flex-col gap-0.5 text-[0.9375rem]">
              {email ? (
                <li>
                  <a className={`${footerLinkClass} break-all`} href={`mailto:${email}`}>
                    {email}
                  </a>
                </li>
              ) : null}
              {phone && phoneLink ? (
                <li>
                  <a className={footerLinkClass} href={phoneLink}>
                    {phone}
                  </a>
                </li>
              ) : null}
              {whatsapp && whatsapp.href ? (
                <li>
                  <a
                    className={footerLinkClass}
                    href={whatsapp.href}
                    target={whatsapp.isExternal ? "_blank" : undefined}
                    rel={whatsapp.isExternal ? "noopener noreferrer" : undefined}
                  >
                    {whatsapp.label}
                    {whatsapp.isExternal ? (
                      <span className="sr-only"> (opens in a new tab)</span>
                    ) : null}
                  </a>
                </li>
              ) : null}
              {address ? <li className="py-1.5">{address}</li> : null}
              <li>
                <Link className={footerLinkClass} href="/contact">
                  {hasContact ? "Contact page" : "Contact the academy"}
                </Link>
              </li>
            </ul>
            {socialLinks.length > 0 ? (
              <ul
                aria-label="Social media"
                className="text-ivory/85 mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm"
              >
                {socialLinks.map((social) => (
                  <li key={social.key}>
                    <a
                      className="text-ivory/85 hover:text-gold focus-visible:ring-gold focus-visible:ring-offset-night inline-flex min-h-11 items-center rounded-sm py-1.5 transition-colors focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:outline-none"
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {social.label}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>

        <div className="border-ivory/15 text-ivory/75 mt-14 flex flex-col gap-4 border-t pt-8 text-sm md:flex-row md:items-center md:justify-between">
          <p>
            &copy; {new Date().getFullYear()} {site.name}. All rights reserved.
          </p>
          <nav aria-label="Legal">
            <ul className="flex flex-wrap gap-x-6 gap-y-1">
              {footerNav.legal.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="hover:text-gold focus-visible:ring-gold focus-visible:ring-offset-night inline-flex min-h-11 items-center rounded-sm py-1.5 transition-colors focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:outline-none"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </Container>
    </footer>
  );
}
