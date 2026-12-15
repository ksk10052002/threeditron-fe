"use client";

import Link from "next/link";
import { useSiteFeatures } from "@/app/context/SiteFeaturesContext";

export default function ProductEnquiry({ name }: { name: string }) {
  const { whatsapp, whatsappNumber } = useSiteFeatures();
  const style = "flex w-full items-center justify-center rounded-xl border border-yellow-500/40 px-4 py-2 text-sm font-bold text-yellow-500 hover:bg-yellow-500 hover:text-black";
  if (whatsapp) {
    const text = encodeURIComponent(`Hello, I’d like to enquire about ${name}. Is it available?`);
    return <a className={style} href={`https://wa.me/${whatsappNumber}?text=${text}`} rel="noopener noreferrer" target="_blank">Enquire on WhatsApp</a>;
  }
  return <Link className={style} href={`/Contact_Us?product=${encodeURIComponent(name)}`}>Enquire about this product</Link>;
}
