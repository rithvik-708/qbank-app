"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BookOpen, CalendarDays, ClipboardList, GraduationCap, History, Layers, LayoutDashboard, LogOut, Search } from "lucide-react";
import ThemeToggle from "./ThemeToggle";

const LINKS = [
  ["/dashboard", "Dashboard", LayoutDashboard],
  ["/tests", "Tests", History],
  ["/performance", "Performance", BarChart3],
  ["/notebook", "Notebook", BookOpen],
  ["/flashcards", "Flashcards", Layers],
  ["/exams", "Practice Exams", GraduationCap],
  ["/planner", "Planner", CalendarDays],
  ["/search", "Search", Search],
] as const;

export default function AppNav({ user }: { user: string }) {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
      <div className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2">
        <Link href="/dashboard" className="mr-3 flex items-center gap-1.5 font-semibold">
          <ClipboardList className="h-5 w-5 text-sky-600" /> QBank
        </Link>
        <nav className="flex items-center gap-0.5">
          {LINKS.map(([href, label, Icon]) => {
            const active = path === href || path.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                className={`btn whitespace-nowrap ${active ? "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" : "btn-ghost text-zinc-600 dark:text-zinc-400"}`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden lg:inline">{label}</span>
              </Link>
            );
          })}
        </nav>
        <span className="ml-auto hidden whitespace-nowrap pl-3 text-xs text-zinc-500 md:inline">{user}</span>
        <ThemeToggle />
        <form action="/api/logout" method="post">
          <button className="btn btn-ghost" title="Sign out" aria-label="Sign out"><LogOut className="h-4 w-4" /></button>
        </form>
      </div>
    </header>
  );
}
