import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { LogOut, LayoutDashboard, ChevronDown, ShieldCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Logo } from "@/components/Logo";
import { NotificationBell } from "@/components/NotificationBell";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSession } from "@/hooks/useSession";
import { formatPhone } from "@shared/eligibility";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export function AppShell({
  nav,
  children,
  variant = "customer",
}: {
  nav: NavItem[];
  children: ReactNode;
  variant?: "customer" | "staff";
}) {
  const [location] = useLocation();
  const { user, logout } = useSession();

  const isActive = (href: string) =>
    location === href || (href !== "/dashboard" && href !== "/ops" && location.startsWith(`${href}/`));

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header
        className={cn(
          "sticky top-0 z-40 border-b",
          variant === "staff" ? "border-white/10 bg-ink text-paper" : "border-ink/10 bg-paper/90 backdrop-blur-md",
        )}
      >
        <div className="container flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <Link href="/" aria-label="Airtel Loan Hub home">
              <Logo variant={variant === "staff" ? "light" : "ink"} />
            </Link>
            <nav className="hidden items-center gap-1 md:flex">
              {nav.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors",
                      isActive(item.href)
                        ? variant === "staff"
                          ? "bg-white/12 text-white"
                          : "bg-ink text-paper"
                        : variant === "staff"
                          ? "text-paper/70 hover:bg-white/8 hover:text-white"
                          : "text-ink/70 hover:bg-ink/5 hover:text-ink",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-1">
            {variant === "staff" && (
              <span className="mr-1 hidden items-center gap-1.5 rounded-full border border-white/20 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-paper/80 sm:flex">
                <ShieldCheck className="h-3 w-3" /> Operations
              </span>
            )}
            <NotificationBell dark={variant === "staff"} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className={cn(
                    "ml-1 h-10 gap-2 rounded-full pl-1 pr-2",
                    variant === "staff" ? "text-paper hover:bg-white/10" : "hover:bg-ink/5",
                  )}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-[12px] font-bold text-white">
                    {initials(user?.fullName)}
                  </span>
                  <span className="hidden text-[13px] font-medium sm:block">
                    {user?.fullName?.split(" ")[0] ?? "Account"}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 border-ink/15">
                <DropdownMenuLabel className="font-normal">
                  <p className="font-display text-sm font-semibold">{user?.fullName}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{formatPhone(user?.phone ?? "")}</p>
                  <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
                    {user?.role === "staff" ? "Operations desk" : "Airtel Money customer"}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href={user?.role === "staff" ? "/ops" : "/dashboard"} className="flex items-center gap-2">
                    <LayoutDashboard className="h-4 w-4" /> Dashboard
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={logout} className="flex items-center gap-2 text-brand focus:text-brand">
                  <LogOut className="h-4 w-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <nav className="scroll-slim container flex gap-1 overflow-x-auto pb-2 md:hidden">
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium",
                  isActive(item.href)
                    ? variant === "staff"
                      ? "bg-white/12 text-white"
                      : "bg-ink text-paper"
                    : variant === "staff"
                      ? "text-paper/70"
                      : "text-ink/65",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="container flex-1 py-8">{children}</main>

      <footer className="border-t border-ink/10 py-6">
        <div className="container flex flex-col gap-1 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>Airtel Loan Hub · Airtel Money digital credit</p>
          <p className="font-mono uppercase tracking-[0.12em]">Support 100 · care@airtellloanhub.co.ke</p>
        </div>
      </footer>
    </div>
  );
}
