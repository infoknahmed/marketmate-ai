"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { SAMPLE_INPUT } from "@/lib/sample";
import {
  seedDemoIfEmpty,
  seedDemoWorkspace,
  useWorkspace,
} from "@/lib/workspace";
import { SampleBadge } from "@/components/workspace/ui";

const NAV = [
  { href: "/profile", label: "Profile" },
  { href: "/campaigns", label: "Campaigns" },
  { href: "/content", label: "Content" },
  { href: "/audiences", label: "Audiences" },
  { href: "/offers", label: "Offers" },
  { href: "/analytics", label: "Analytics" },
  { href: "/business", label: "Business" },
  { href: "/tools", label: "Tools" },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const workspace = useWorkspace();
  const isSample = workspace.dashboard !== null && workspace.input.trim() === SAMPLE_INPUT.trim();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("demo")) seedDemoIfEmpty();
  }, []);

  function loadDemo() {
    if (workspace.dashboard) {
      const replace = window.confirm(
        "Load the sample workspace? This replaces the saved plan in this browser."
      );
      if (!replace) return;
    }
    seedDemoWorkspace();
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="font-display text-lg uppercase leading-none tracking-wide text-foreground"
          >
            MarketMate<span className="text-primary">.</span>AI
          </Link>
          {isSample ? <SampleBadge label="Sample plan" /> : null}
          <nav
            aria-label="Workspace"
            className="order-3 -mx-1 w-full overflow-x-auto sm:order-2 sm:mx-0 sm:w-auto sm:flex-1"
          >
            <ul className="flex items-center gap-1 px-1">
              {NAV.map((item) => {
                const active = pathname === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        active
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="order-2 ml-auto flex items-center gap-2 sm:order-3">
            <button
              type="button"
              onClick={loadDemo}
              className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Try the demo
            </button>
          </div>
        </div>
      </header>

      <main id="workspace-main" className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      <footer className="mx-auto max-w-7xl px-4 pb-10 text-xs text-muted-foreground sm:px-6">
        <p>
          Numbers are computed in your browser from the assumptions you enter. Demo
          figures are labelled sample data. Nothing is published automatically.
        </p>
      </footer>
    </div>
  );
}
