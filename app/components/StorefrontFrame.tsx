"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export default function StorefrontFrame({ children, header, footer, socials }: {
  children: ReactNode;
  header: ReactNode;
  footer: ReactNode;
  socials: ReactNode;
}) {
  const pathname = usePathname();

  if (pathname === "/admin" || pathname.startsWith("/admin/")) return children;

  return (
    <>
      {header}
      <main>{socials}{children}</main>
      {footer}
    </>
  );
}
