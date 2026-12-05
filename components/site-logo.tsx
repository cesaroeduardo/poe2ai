import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function SiteLogo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("inline-flex shrink-0 items-center gap-2 sm:gap-3", className)}>
      <Image
        src="/images/favicon.png"
        alt="Luminarch Companion"
        width={36}
        height={36}
        priority
        className="h-7 w-7 shrink-0 rounded-sm object-contain sm:h-9 sm:w-9"
      />
      <span className="whitespace-nowrap font-heading text-[0.9375rem] font-bold tracking-tight text-white sm:text-lg">
        Luminarch<span className="hidden min-[440px]:inline"> Companion</span>
      </span>
    </Link>
  );
}
