import { useState } from "react";
import { Link } from "wouter";
import { ArrowUpRight, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Logo } from "@/components/Logo";
import { useSession } from "@/hooks/useSession";

const NAV = [
  { href: "/#products", label: "Products" },
  { href: "/calculator", label: "Calculator" },
  { href: "/eligibility", label: "Check limit" },
  { href: "/#how", label: "How it works" },
  { href: "/#faq", label: "FAQs" },
];

export function SiteHeader() {
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const accountHref = user ? (user.role === "staff" ? "/ops" : "/dashboard") : "/login";
  const accountLabel = user ? (user.role === "staff" ? "Operations" : "Dashboard") : "Sign in";

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-paper/85 backdrop-blur-md">
      <div className="container flex h-[68px] items-center justify-between gap-6">
        <Link href="/" className="flex items-center" aria-label="Airtel Loan Hub home">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-7 text-[13.5px] font-medium text-ink/80 lg:flex">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className="transition-colors hover:text-brand">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <Link
            href="/track"
            className="hidden rounded-full px-3 py-2 text-[13.5px] font-medium text-ink/80 transition-colors hover:text-brand md:block"
          >
            Track application
          </Link>
          <Link
            href={accountHref}
            className="hidden rounded-full px-3 py-2 text-[13.5px] font-medium text-ink/80 transition-colors hover:text-brand sm:block"
          >
            {accountLabel}
          </Link>
          <Button asChild className="hidden rounded-full bg-brand px-5 font-semibold hover:bg-brand-deep sm:inline-flex">
            <Link href="/apply">
              Apply now <ArrowUpRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[86vw] max-w-sm border-l-ink bg-paper p-6">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <Logo />
              <nav className="mt-10 flex flex-col gap-1">
                {NAV.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="border-b border-ink/10 py-3.5 font-display text-lg font-semibold"
                  >
                    {item.label}
                  </a>
                ))}
                <Link href="/track" onClick={() => setOpen(false)} className="border-b border-ink/10 py-3.5 font-display text-lg font-semibold">
                  Track application
                </Link>
                <Link href={accountHref} onClick={() => setOpen(false)} className="border-b border-ink/10 py-3.5 font-display text-lg font-semibold">
                  {accountLabel}
                </Link>
              </nav>
              <Button asChild className="mt-8 w-full rounded-full bg-brand py-6 text-base hover:bg-brand-deep">
                <Link href="/apply" onClick={() => setOpen(false)}>
                  Apply now
                </Link>
              </Button>
              <p className="mt-6 font-mono text-[10px] uppercase leading-relaxed tracking-[0.14em] text-muted-foreground">
                Airtel Money loans · Kenya
                <br />
                Support 100
              </p>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-ink text-paper">
      <div className="container py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo variant="light" />
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-paper/65">
              Digital credit for Airtel Money customers. Borrow from KES 500, repay from your wallet,
              keep your business moving.
            </p>
            <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.18em] text-paper/45">
              Support · 100 (toll free)
              <br />
              care@airtellloanhub.co.ke
            </p>
          </div>

          <FooterColumn
            title="Borrow"
            links={[
              { label: "Airtel Express", href: "/#products" },
              { label: "Airtel Flex", href: "/#products" },
              { label: "Airtel Plus", href: "/#products" },
              { label: "Repayment calculator", href: "/calculator" },
            ]}
          />
          <FooterColumn
            title="Manage"
            links={[
              { label: "Apply for a loan", href: "/apply" },
              { label: "Track application", href: "/track" },
              { label: "Your dashboard", href: "/dashboard" },
              { label: "Sign in", href: "/login" },
            ]}
          />
          <FooterColumn
            title="Company"
            links={[
              { label: "How it works", href: "/#how" },
              { label: "Security", href: "/#trust" },
              { label: "FAQs", href: "/#faq" },
              { label: "Operations console", href: "/ops" },
            ]}
          />
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-paper/15 pt-6 text-[11px] text-paper/45 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} Airtel Loan Hub. A demonstration product experience.</p>
          <p className="font-mono uppercase tracking-[0.14em]">
            Licensed digital credit provider · Nairobi, Kenya
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div>
      <p className="eyebrow text-paper/40">{title}</p>
      <ul className="mt-4 space-y-2.5 text-sm text-paper/75">
        {links.map((link) => (
          <li key={link.label}>
            <a href={link.href} className="transition-colors hover:text-brand">
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
