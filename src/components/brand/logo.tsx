import Image from "next/image";
import builtInLogo from "@/assets/brand/kick789-logo.webp";
import { getI18n } from "@/i18n/rsc";
import { getBranding } from "@/server/branding";
import { imageSrc } from "@/domain/media-ref";

/**
 * The uploaded back-office logo (else the site logo), or the built-in Kick789 wordmark the member
 * site shows too. `className` sets an uploaded logo's height; the built-in wordmark is wide (about 5.6 to
 * 1), so `wordmarkClassName` sets its width instead.
 */
export async function BrandMark({ className = "h-11", wordmarkClassName = "w-[7.75rem]" }: { className?: string; wordmarkClassName?: string }) {
  const { adminLogo, logo } = await getBranding();
  const file = adminLogo ?? logo;
  // Always at the top of the screen (menu, phone bar, sign-in), so never lazy-loaded.
  if (!file) return <Image src={builtInLogo} alt="Kick789" sizes="16rem" loading="eager" className={`h-auto max-w-full shrink-0 ${wordmarkClassName}`} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={imageSrc(file, 320) ?? ""} alt="" className={`w-auto max-w-40 shrink-0 object-contain ${className}`} />;
}

/** The logo plus the brand name in the page's language; the built-in wordmark already spells the name. */
export async function Logo({
  className = "",
  nameClassName = "",
  tone = "ink",
}: {
  className?: string;
  /** e.g. "max-sm:hidden" where a phone header needs the room */
  nameClassName?: string;
  tone?: "ink" | "white";
}) {
  const [{ t }, { adminLogo, logo }] = await Promise.all([getI18n(), getBranding()]);
  const builtIn = !(adminLogo ?? logo);
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <BrandMark className="h-8" wordmarkClassName="w-40" />
      {builtIn ? null : (
        <span className={`whitespace-nowrap text-lg font-semibold tracking-tight ${tone === "white" ? "text-white" : "text-ink"} ${nameClassName}`}>
          {t.common.brand}
        </span>
      )}
    </span>
  );
}
