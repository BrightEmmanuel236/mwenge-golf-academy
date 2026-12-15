import Link from "@/components/app-link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { bookTraining, supportNav } from "@/lib/site";
import { DesktopNav } from "./desktop-nav";
import { MobileMenu } from "./mobile-menu";
import { NavDropdown } from "./nav-dropdown";

export function SiteHeader() {
  return (
    <header className="border-line bg-ivory/95 supports-[backdrop-filter]:bg-ivory/85 sticky top-0 z-40 border-b backdrop-blur">
      <div className="mx-auto flex h-[76px] w-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:gap-6 sm:px-8 xl:h-[88px]">
        <Link
          href="/"
          aria-label="Mwenge Golf Academy, home"
          className="focus-visible:ring-canopy focus-visible:ring-offset-ivory shrink-0 rounded-sm focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          <Logo priority sizes="(min-width: 1280px) 101px, 84px" className="h-[60px] xl:h-[72px]" />
        </Link>

        <DesktopNav />

        <div className="flex items-center gap-3">
          <div className="hidden xl:block">
            <NavDropdown label="Support Us" items={supportNav} appearance="button" align="right" />
          </div>
          <Button asChild className="hidden sm:inline-flex">
            <Link href={bookTraining.href}>{bookTraining.label}</Link>
          </Button>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
