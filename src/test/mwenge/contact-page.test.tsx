import type { ComponentType, ReactNode } from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { site } from "@/lib/site";

vi.mock("@/components/app-link", () => ({
  default: ({ href, children }: { href: string; children?: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("@/hooks/use-pathname", () => ({ usePathname: () => "/contact" }));
vi.mock("@/routes/__root", () => ({ ErrorComponent: () => null, NotFoundComponent: () => null }));
import { Route } from "@/routes/contact";

const ContactPage = Route.options.component as ComponentType;
const originalContact = { ...site.contact };
afterEach(() => {
  cleanup();
  Object.assign(site.contact, originalContact);
  vi.restoreAllMocks();
});

describe("contact page optional details (PRD 4.13)", () => {
  it("renders a WhatsApp-only contact list without empty items or phone/email links", () => {
    Object.assign(site.contact, {
      email: null,
      phone: " ",
      whatsapp: "+256 700 000001",
      address: null,
      safeguardingEmail: null,
    });
    render(<ContactPage />);
    const aside = screen.getByRole("complementary", { name: "Other ways to reach the academy" });
    expect(within(aside).getByRole("link", { name: /WhatsApp:/ })).toHaveAttribute(
      "href",
      "https://wa.me/256700000001",
    );
    expect(within(aside).getAllByRole("list")).toHaveLength(1);
    expect(within(aside).getAllByRole("listitem")).toHaveLength(1);
    expect(aside.querySelector('a[href^="tel:"], a[href^="mailto:"]')).toBeNull();
  });
  it("omits the contact list when all fields are blank", () => {
    Object.assign(site.contact, {
      email: " ",
      phone: null,
      whatsapp: "\n",
      address: "\t",
      safeguardingEmail: null,
    });
    render(<ContactPage />);
    const aside = screen.getByRole("complementary", { name: "Other ways to reach the academy" });
    expect(within(aside).queryByRole("list")).toBeNull();
    expect(
      aside.querySelector('a[href^="tel:"], a[href^="mailto:"], a[href^="https://wa.me"]'),
    ).toBeNull();
  });
  it("omits malformed email, safeguarding email, phone and WhatsApp values", () => {
    Object.assign(site.contact, {
      email: "not-an-email",
      phone: "+",
      whatsapp: "javascript:alert(1)",
      address: null,
      safeguardingEmail: "bad@",
    });
    render(<ContactPage />);
    const aside = screen.getByRole("complementary", { name: "Other ways to reach the academy" });
    expect(within(aside).queryByRole("list")).toBeNull();
    expect(
      aside.querySelector('a[href^="tel:"], a[href^="mailto:"], a[href^="https://wa.me"]'),
    ).toBeNull();
  });
});
