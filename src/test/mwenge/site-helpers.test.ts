import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getSocialLinks,
  safeEmail,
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
    expect(safeEmail(value)).toBeNull();
    expect(safeExternalUrl(value)).toBeNull();
  });
  it("trims supplied contact text", () => {
    expect(trimNonEmpty("  Academy address  ")).toBe("Academy address");
  });
  it("validates and normalizes supplied emails", () => {
    expect(safeEmail(" Info@Example.com ")).toBe("info@example.com");
    expect(safeEmail("not-an-email")).toBeNull();
    expect(safeEmail("a@b")).toBeNull();
  });
  it.each([
    "javascript:alert(1)",
    "data:text/html,test",
    "ftp://example.com",
    "https://user:pass@example.com",
    "https://user@example.com/path",
    "/contact",
    "not a URL",
  ])("rejects unsafe or malformed external URL: %s", (value) => {
    expect(safeExternalUrl(value)).toBeNull();
  });
  it("normalizes http and https links", () => {
    expect(safeExternalUrl(" https://example.com ")).toBe("https://example.com/");
    expect(safeExternalUrl("http://example.com/path")).toBe("http://example.com/path");
  });
  it("creates a telephone link from a formatted number but rejects malformed text", () => {
    expect(telHref("+256 (700) 000-001")).toBe("tel:+256700000001");
    expect(telHref("not supplied")).toBeNull();
    expect(telHref("+")).toBeNull();
    expect(telHref("++1234567")).toBeNull();
    expect(telHref("12+34567")).toBeNull();
    expect(telHref("call 256700000001")).toBeNull();
    expect(telHref("12345")).toBeNull();
  });
  it("supports valid WhatsApp numbers and WhatsApp URLs while rejecting unsafe inputs", () => {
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
    expect(whatsappLink(" ")).toEqual({ href: null, label: "WhatsApp", isExternal: false });
    expect(whatsappLink("javascript:alert(1)")).toEqual({
      href: null,
      label: "WhatsApp",
      isExternal: false,
    });
    expect(whatsappLink("https://example.com/256700000001")).toEqual({
      href: null,
      label: "WhatsApp",
      isExternal: false,
    });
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
