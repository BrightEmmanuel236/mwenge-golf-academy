import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getSocialLinks,
  safeExternalUrl,
  site,
  telHref,
  trimNonEmpty,
  whatsappLink,
} from "@/lib/site";

const originalSocial = { ...site.social };
afterEach(() => {
  Object.assign(site.social, originalSocial);
  vi.restoreAllMocks();
});

describe("site contact sanitization (PRD 4.13)", () => {
  it.each([null, undefined, "", " \n\t "])("omits blank values: %s", (value) => {
    expect(trimNonEmpty(value)).toBeNull();
    expect(safeExternalUrl(value)).toBeNull();
  });
  it("trims supplied contact text", () => {
    expect(trimNonEmpty("  Academy address  ")).toBe("Academy address");
  });
  it.each([
    "javascript:alert(1)",
    "data:text/html,test",
    "ftp://example.com",
    "/contact",
    "not a URL",
  ])("rejects unsafe or malformed external URL: %s", (value) => {
    expect(safeExternalUrl(value)).toBeNull();
  });
  it("normalizes http and https links", () => {
    expect(safeExternalUrl(" https://example.com ")).toBe("https://example.com/");
    expect(safeExternalUrl("http://example.com/path")).toBe("http://example.com/path");
  });
  it("creates a telephone link from a formatted number but not blank text", () => {
    expect(telHref("+256 (700) 000-001")).toBe("tel:+256700000001");
    expect(telHref("not supplied")).toBeNull();
  });
  it("supports a WhatsApp number and an explicit URL", () => {
    expect(whatsappLink("+256 700 000001")).toEqual({
      href: "https://wa.me/256700000001",
      label: "WhatsApp: +256 700 000001",
      isExternal: true,
    });
    expect(whatsappLink(" https://wa.me/256700000001 ")).toEqual({
      href: "https://wa.me/256700000001",
      label: "WhatsApp",
      isExternal: true,
    });
    expect(whatsappLink(" ").href).toBeNull();
  });
  it("returns only valid supplied social links", () => {
    Object.assign(site.social, {
      facebook: " https://facebook.com/academy ",
      instagram: "javascript:alert(1)",
      x: " ",
      youtube: null,
      linkedin: "not a URL",
    });
    expect(getSocialLinks()).toEqual([
      { key: "facebook", label: "Facebook", href: "https://facebook.com/academy" },
    ]);
  });
});
