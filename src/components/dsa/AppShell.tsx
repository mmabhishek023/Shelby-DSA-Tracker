import { Link, useLocation } from "@tanstack/react-router";
import {
  Terminal,
  LayoutGrid,
  Sparkles,
  CalendarCheck2,
  Trophy,
  ArrowUpRight,
  CircleCheck,
} from "lucide-react";
import { useDsa } from "./DsaProvider";
import type { ReactNode } from "react";
export function AppShell({ children }: { children: ReactNode }) {
  const { due, ready, state } = useDsa();
  const { pathname } = useLocation();
  const tabs = [
    { to: "/" as const, name: "Tracker", icon: LayoutGrid },
    { to: "/ai-import" as const, name: "AI Import", icon: Sparkles },
    { to: "/revisions" as const, name: "Today's Revisions", icon: CalendarCheck2 },
    { to: "/contest" as const, name: "Sunday Contest", icon: Trophy },
  ];
  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          <Link to="/" className="brand" aria-label="DSA Quest Tracker home">
            <div className="brand-mark">
              <Terminal size={20} strokeWidth={2.3} />
            </div>
            <div className="brand-name">
              DSA Quest <span>Tracker</span>
            </div>
          </Link>
          <nav className="nav-tabs" aria-label="Main navigation">
            {tabs.map((tab) => (
              <Link
                key={tab.to}
                to={tab.to}
                className={`nav-tab ${pathname === tab.to ? `active ${tab.to === "/ai-import" ? "ai-active" : ""}` : ""}`}
              >
                <tab.icon />
                {tab.name}
                {tab.to === "/revisions" && due.length > 0 && (
                  <span className="nav-count">{due.length}</span>
                )}
              </Link>
            ))}
          </nav>
          <span className="local-status">
            <span className="status-dot" />
            {ready ? "Saved locally" : "Loading"}
          </span>
        </div>
      </header>
      <main className="app-content">
        {children}
        <footer className="app-footer">
          <span className="footer-message">
            <CircleCheck /> {state.questions.length} questions · {state.topics.length} topics
          </span>
          <span className="flex items-center gap-2">
            DSA QUEST / v1.0 <ArrowUpRight size={11} />
          </span>
        </footer>
      </main>
    </>
  );
}
