"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BarChart3, BookOpen, CalendarDays, ClipboardList, GraduationCap, History, Layers, LayoutDashboard, LogOut, Menu,
  PlusSquare, Search, UserCircle2, X,
} from "lucide-react";
import ThemeToggle from "./ThemeToggle";

type Item = { href: string; label: string; Icon: typeof Menu; match?: (p: string) => boolean };

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "QBank",
    items: [
      { href: "/dashboard", label: "Dashboard", Icon: LayoutDashboard, match: (p) => p === "/dashboard" },
      { href: "/dashboard#create", label: "Create Test", Icon: PlusSquare, match: () => false },
      { href: "/tests", label: "Previous Tests", Icon: History },
      { href: "/performance", label: "Performance", Icon: BarChart3 },
      { href: "/bank", label: "Question Bank", Icon: Search },
    ],
  },
  {
    title: "Study tools",
    items: [
      { href: "/notebook", label: "Notebook", Icon: BookOpen },
      { href: "/flashcards", label: "Flashcards", Icon: Layers },
      { href: "/planner", label: "Study Planner", Icon: CalendarDays },
    ],
  },
  {
    title: "Assessments",
    items: [{ href: "/exams", label: "Practice Exams", Icon: GraduationCap }],
  },
];

const ALL = GROUPS.flatMap((g) => g.items);

export default function AppNav({ user }: { user: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);

  const current = ALL.find((i) => (i.match ? i.match(path) : path === i.href || path.startsWith(i.href + "/")));

  return (
    <>
      {/* page header (menu button on phones) */}
      <div className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-slate-200 bg-white px-3 md:px-6 dark:border-zinc-800 dark:bg-zinc-900">
        <button className="btn btn-ghost px-2 md:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="text-lg font-semibold text-[#14325c] dark:text-zinc-100">{current?.label ?? "QBank"}</h1>
      </div>

      {open && <div className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={() => setOpen(false)} />}

      <aside
        className={`qb-sidebar fixed inset-y-0 left-0 z-50 flex w-60 flex-col bg-[#14325c] text-white shadow-xl transition-transform md:z-30 md:w-16 md:translate-x-0 md:shadow-none lg:w-60 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex h-14 shrink-0 items-center gap-2 border-b border-white/10 px-4 md:justify-center md:px-0 lg:justify-start lg:px-4">
          <ClipboardList className="h-6 w-6 shrink-0 text-sky-300" />
          <span className="text-lg font-semibold tracking-tight md:hidden lg:inline">QBank</span>
          <button className="btn ml-auto px-1.5 hover:bg-white/10 md:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3">
          {GROUPS.map((g) => (
            <div key={g.title} className="mb-3">
              <div className="px-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-white/45 md:hidden lg:block">{g.title}</div>
              {g.items.map(({ href, label, Icon, match }) => {
                const active = match ? match(path) : path === href || path.startsWith(href + "/");
                return (
                  <Link
                    key={href}
                    href={href}
                    title={label}
                    className={`flex items-center gap-3 border-l-4 px-4 py-2.5 text-sm transition-colors md:justify-center md:px-0 lg:justify-start lg:px-4 ${
                      active ? "border-sky-400 bg-white/12 font-semibold text-white" : "border-transparent text-white/75 hover:bg-white/8 hover:text-white"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    <span className="md:hidden lg:inline">{label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/10 p-3">
          <div className="mb-2 flex items-center gap-2 px-1 text-sm text-white/80 md:justify-center lg:justify-start" title={user}>
            <UserCircle2 className="h-5 w-5 shrink-0" />
            <span className="truncate md:hidden lg:inline">{user}</span>
          </div>
          <div className="flex items-center gap-1 md:flex-col lg:flex-row">
            <ThemeToggle className="hover:bg-white/10" />
            <form action="/api/logout" method="post" className="lg:ml-auto">
              <button className="btn hover:bg-white/10" title="Sign out" aria-label="Sign out">
                <LogOut className="h-4 w-4" /> <span className="md:hidden lg:inline">Sign out</span>
              </button>
            </form>
          </div>
        </div>
      </aside>
    </>
  );
}
