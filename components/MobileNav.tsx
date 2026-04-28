"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import LangToggle from "./LangToggle";
import { useLang } from "@/lib/storage";
import { t } from "@/lib/i18n";

const NAV_KEYS = [
  { href: "/", key: "nav_dashboard" },
  { href: "/new", key: "nav_new" },
  { href: "/documents", key: "nav_documents" },
  { href: "/clients", key: "nav_clients" },
  { href: "/settings", key: "nav_settings" },
] as const;

export default function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [lang] = useLang();
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
      <Link href="/" className="flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-600 text-white text-sm font-bold">
          F
        </div>
        <span className="font-bold text-slate-900">FacturAI</span>
      </Link>
      <div className="flex items-center gap-2">
        <LangToggle compact />
        <button
          type="button"
          className="rounded-md p-2 text-slate-600 hover:bg-slate-100"
          onClick={() => setOpen((v) => !v)}
          aria-label="Menu"
        >
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {open ? (
              <>
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </>
            ) : (
              <>
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </>
            )}
          </svg>
        </button>
      </div>
      {open && (
        <div className="absolute left-0 right-0 top-14 z-30 border-b border-slate-200 bg-white shadow-md">
          <nav className="flex flex-col p-2">
            {NAV_KEYS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`rounded-md px-3 py-2 text-sm font-medium ${
                    active
                      ? "bg-brand-50 text-brand-700"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {t(lang, item.key)}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
