import Link from "@/components/app-link";
import { Logo } from "@/components/brand/logo";
import { Container } from "@/components/layout/container";
import { footerNav, getSocialLinks, site, telHref, trimNonEmpty, whatsappLink } from "@/lib/site";

function FooterList({
  title,
  links,
}: {
  title: string;
  links: readonly { label: string; href: string }[];
}) {
  return (
    <div>
      <h2 className="text-gold font-sans text-sm font-semibold">{title}</h2>
      <ul className="mt-4 flex flex-col gap-1">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="text-ivory/85 hover:text-gold inline-block py-1.5 text-[0.9375rem] transition-colors"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SiteFooter() {
  const email = trimNonEmpty(site.contact.email);
  const phone = trimNonEmpty(site.contact.phone);
  const phoneLink = phone ? telHref(phone) : null;
  const whatsappRaw = trimNonEmpty(site.contact.whatsapp);
  const whatsapp = whatsappRaw ? whatsappLink(whatsappRaw) : null;
  const address = trimNonEmpty(site.contact.address);
  const socialLinks = getSocialLinks();
  const hasContact = Boolean(email || phone || whatsappRaw || address);

  return (
    <footer data-surface="dark" className="bg-night text-ivory">
      <Container className="py-16 md:py-20">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="flex max-w-sm flex-col gap-5">
            <Logo surface="dark" sizes="124px" className="h-28 self-start" />
            <p className="text-ivory/85 text-[0.9375rem]">{site.tagline}</p>
          </div>
          <FooterList title="Explore" links={footerNav.explore} />
          <FooterList title="Support" links={footerNav.support} />
          <div>
            <h2 className="text-gold font-sans text-sm font-semibold">Get in touch</h2>
            <ul className="text-ivory/85 mt-4 flex flex-col gap-1 text-[0.9375rem]">
              {email ? (
                <li>
                  <a className="hover:text-gold inline-block py-1.5" href={`mailto:${email}`}>
                    {email}
                  </a>
                </li>
              ) : null}
              {phone ? (
                <li>
                  {phoneLink ? (
                    <a className="hover:text-gold inline-block py-1.5" href={phoneLink}>
                      {phone}
                    </a>
                  ) : (
                    <span className="inline-block py-1.5">{phone}</span>
                  )}
                </li>
              ) : null}
              {whatsapp ? (
                <li>
                  {whatsapp.href ? (
                    <a
                      className="hover:text-gold inline-block py-1.5"
                      href={whatsapp.href}
                      target={whatsapp.isExternal ? "_blank" : undefined}
                      rel={whatsapp.isExternal ? "noopener noreferrer" : undefined}
                    >
                      {whatsapp.label}
                      {whatsapp.isExternal ? (
                        <span className="sr-only"> (opens in a new tab)</span>
                      ) : null}
                    </a>
                  ) : (
                    <span className="inline-block py-1.5">{whatsapp.label}</span>
                  )}
                </li>
              ) : null}
              {address ? <li className="py-1.5">{address}</li> : null}
              <li>
                <Link className="hover:text-gold inline-block py-1.5" href="/contact">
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
                      className="hover:text-gold inline-block py-1.5"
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
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {footerNav.legal.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="hover:text-gold inline-block py-1.5">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </footer>
  );
}
