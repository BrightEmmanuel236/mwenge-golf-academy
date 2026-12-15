import { createFileRoute } from "@tanstack/react-router";
import Link from "@/components/app-link";
import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { ContactForm } from "@/components/site/contact-form";
import { ContentPending } from "@/components/site/content-pending";
import { pageHead } from "@/lib/seo";
import { getSocialLinks, safeEmail, site, telHref, trimNonEmpty, whatsappLink } from "@/lib/site";
import { ErrorComponent, NotFoundComponent } from "./__root";

const contactLinkClass =
  "text-canopy hover:text-fairway focus-visible:ring-canopy focus-visible:ring-offset-ivory inline-flex min-h-11 items-center rounded-sm underline underline-offset-4 break-all focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:outline-none";

function ContactPage() {
  const email = safeEmail(site.contact.email);
  const phoneRaw = trimNonEmpty(site.contact.phone);
  const phoneLink = phoneRaw ? telHref(phoneRaw) : null;
  const phone = phoneLink ? phoneRaw : null;
  const whatsappRaw = trimNonEmpty(site.contact.whatsapp);
  const whatsappParsed = whatsappRaw ? whatsappLink(whatsappRaw) : null;
  const whatsapp = whatsappParsed?.href ? whatsappParsed : null;
  const address = trimNonEmpty(site.contact.address);
  const safeguardingEmail = safeEmail(site.contact.safeguardingEmail);
  const socialLinks = getSocialLinks();
  const hasDetails = Boolean(email || phone || whatsapp || address);
  return (
    <>
      <PageHeader
        title="Contact the academy"
        lead="Send a message and the academy will reply. For training, programs, donations, equipment or partnerships, choose the topic that fits best."
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Contact" }]}
      />
      <Section space="compact" className="md:py-20">
        <Container className="grid gap-12 lg:grid-cols-[1.5fr_1fr] lg:gap-16">
          <div className="min-w-0">
            <h2 className="mb-6 text-2xl">Send a message</h2>
            <ContactForm />
          </div>

          <aside
            className="flex min-w-0 flex-col gap-8"
            aria-label="Other ways to reach the academy"
          >
            <div>
              <h2 className="text-2xl">Contact details</h2>
              {hasDetails ? (
                <ul className="mt-4 flex flex-col gap-1">
                  {email ? (
                    <li>
                      <a className={contactLinkClass} href={`mailto:${email}`}>
                        {email}
                      </a>
                    </li>
                  ) : null}
                  {phone && phoneLink ? (
                    <li>
                      <a className={contactLinkClass} href={phoneLink}>
                        {phone}
                      </a>
                    </li>
                  ) : null}
                  {whatsapp && whatsapp.href ? (
                    <li>
                      <a
                        className={contactLinkClass}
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
                  {address ? <li className="py-2">{address}</li> : null}
                </ul>
              ) : (
                <div className="mt-4">
                  <ContentPending what="Email, phone, WhatsApp and address, plus a map and opening hours." />
                </div>
              )}
              {socialLinks.length > 0 ? (
                <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2" aria-label="Social media">
                  {socialLinks.map((social) => (
                    <li key={social.key}>
                      <a
                        className={contactLinkClass}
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

            <div className="bg-sand rounded-md p-6">
              <h2 className="text-2xl">Safeguarding concerns</h2>
              <p className="text-slate mt-2">
                If you are worried about the safety of a young person, tell the academy straight
                away.
              </p>
              {safeguardingEmail ? (
                <p className="mt-3">
                  <a
                    className="text-canopy hover:text-fairway focus-visible:ring-canopy focus-visible:ring-offset-sand inline-flex min-h-11 items-center rounded-sm underline underline-offset-4 break-all focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:outline-none"
                    href={`mailto:${safeguardingEmail}`}
                  >
                    {safeguardingEmail}
                  </a>
                </p>
              ) : (
                <div className="mt-3">
                  <ContentPending what="A dedicated safeguarding contact, which goes directly to the Safeguarding Lead." />
                </div>
              )}
              <p className="mt-3 text-sm">
                <Link
                  href="/legal/safeguarding"
                  className="text-canopy hover:text-fairway focus-visible:ring-canopy focus-visible:ring-offset-sand inline-flex min-h-11 items-center rounded-sm underline underline-offset-4 focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  Read the safeguarding page
                </Link>
              </p>
            </div>
          </aside>
        </Container>
      </Section>
    </>
  );
}

export const Route = createFileRoute("/contact")({
  errorComponent: ErrorComponent,
  notFoundComponent: NotFoundComponent,
  head: () =>
    pageHead({
      title: "Contact",
      description:
        "Contact Mwenge Golf Academy about training, junior programs, donations, equipment donations or partnerships.",
      path: "/contact",
    }),
  component: ContactPage,
});
