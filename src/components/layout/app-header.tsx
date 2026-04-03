import type { Route } from "next";
import Link from "next/link";
import { CalendarDays, House, ListFilter, Settings2, Sparkles } from "lucide-react";

const links = [
  {
    href: "/" as Route,
    label: "Home",
    icon: House,
  },
  {
    href: "/setup" as Route,
    label: "Setup",
    icon: Sparkles,
  },
  {
    href: "/calendar" as Route,
    label: "Calendar",
    icon: CalendarDays,
  },
  {
    href: "/queue" as Route,
    label: "Queue",
    icon: ListFilter,
  },
  {
    href: "/settings" as Route,
    label: "Settings",
    icon: Settings2,
  },
] as const;

export function AppHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-white/50 bg-white/55 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-6 py-4 sm:px-10 lg:px-12">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--brand),var(--brand-contrast))] text-sm font-semibold text-white shadow-[0_16px_30px_-18px_rgba(15,23,42,0.6)]">
            SC
          </div>
          <div>
            <Link className="text-lg font-semibold tracking-tight" href="/">
              SportsCal
            </Link>
            <p className="text-sm text-[var(--muted-foreground)]">
              Family sports scheduling
            </p>
          </div>
        </div>
        <nav
          aria-label="Primary"
          className="flex flex-wrap items-center gap-2 rounded-full border border-white/70 bg-white/70 p-1 shadow-[0_18px_40px_-26px_rgba(15,23,42,0.45)] backdrop-blur"
        >
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface)] hover:shadow-sm"
              href={href}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
