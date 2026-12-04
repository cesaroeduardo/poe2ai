import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function SiteLogo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("inline-flex items-center gap-3", className)}>
      <Image
        src="/images/favicon.png"
        alt="Luminarch Companion"
        width={36}
        height={36}
        priority
        className="h-9 w-9 rounded-sm object-contain"
      />
      <span className="font-heading text-sm font-semibold uppercase tracking-poe-widest text-poe-gold">
        Luminarch Companion
      </span>
    </Link>
  );
}
