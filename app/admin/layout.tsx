"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/app/context/AuthContext";
import { ArrowUpRight, Box, FolderKanban, LayoutDashboard, LogOut, ShoppingBag, UsersRound } from "lucide-react";

const navigation = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/products", label: "Products", icon: Box },
  { href: "/admin/projects", label: "Projects", icon: FolderKanban },
  { href: "/admin/users", label: "Customers", icon: UsersRound },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { authChecked, user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isAdmin = user?.role?.toLowerCase() === "admin";

  useEffect(() => {
    if (authChecked && !isAdmin) router.replace(user ? "/" : "/login");
  }, [authChecked, isAdmin, router, user]);

  if (!authChecked) {
    return <p role="status" className="grid min-h-screen place-items-center bg-[#121214] text-sm text-zinc-400">Checking admin access…</p>;
  }
  if (!isAdmin) return null;

  const active = navigation.find(({ href }) => pathname === href || (href !== "/admin" && pathname.startsWith(href + "/")));

  return (
    <div className="min-h-screen bg-[#121214] text-zinc-100 [color-scheme:dark] lg:grid lg:grid-cols-[228px_minmax(0,1fr)]">
      <a href="#admin-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-yellow-400 focus:px-4 focus:py-2 focus:text-black">Skip to content</a>
      <aside className="border-b border-white/10 bg-[#101012] lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-5 lg:py-7">
          <Link href="/admin" className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-yellow-400">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-yellow-400 text-zinc-950"><Box size={20} strokeWidth={2.25} /></span>
            <span className="min-w-0">
              <span className="block text-sm font-extrabold tracking-tight">THREEDITRON</span>
              <span className="block text-xs text-zinc-400">Admin workspace</span>
            </span>
          </Link>
          <Link href="/" aria-label="View storefront" className="rounded-lg border border-white/10 p-2 text-zinc-300 hover:text-yellow-400 lg:hidden"><ArrowUpRight size={18} /></Link>
        </div>

        <nav aria-label="Admin navigation" className="grid grid-cols-5 gap-1 px-2 pb-3 sm:px-5 lg:flex lg:flex-col lg:gap-1.5 lg:px-3">
          {navigation.map(({ href, label, icon: Icon }) => {
            const selected = active?.href === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={selected ? "page" : undefined}
                className={"flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2.5 text-[10px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-yellow-400 sm:text-xs lg:flex-row lg:gap-3 lg:px-3 lg:text-sm " + (selected ? "bg-yellow-400/12 text-yellow-300" : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100")}
              >
                <Icon size={18} className="shrink-0" />{label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto hidden border-t border-white/10 p-4 lg:block">
          <Link href="/" className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-zinc-400 hover:bg-white/5 hover:text-yellow-300">
            View storefront <ArrowUpRight size={16} />
          </Link>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="flex min-h-14 items-center justify-between gap-3 border-b border-white/10 bg-[#151517] px-4 sm:px-6 lg:px-8">
          <p className="text-sm font-medium text-zinc-300">{active?.label ?? "Admin"}</p>
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <span className="max-w-28 truncate text-sm text-zinc-400 sm:max-w-60" title={user?.name}>{user?.name}</span>
            <button type="button" onClick={() => void logout()} className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400">
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </header>
        <main id="admin-content" className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
