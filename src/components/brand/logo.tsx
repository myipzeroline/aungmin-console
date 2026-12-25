import { getI18n } from "@/i18n/rsc";
import { getBranding } from "@/server/branding";
import { imageSrc } from "@/domain/media-ref";
import builtInLogo from "@/assets/brand/default-logo.webp";

/**
 * The uploaded back-office logo (else the site logo), or, until one is uploaded on the branding page, the
 * built-in mark. `className` sets the logo's height.
 */
export async function BrandMark({ className = "h-11" }: { className?: string }) {
  const { adminLogo, logo } = await getBranding();
  const src = imageSrc(adminLogo ?? logo, 480) ?? builtInLogo.src;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className={`w-auto max-w-40 shrink-0 object-contain ${className}`} />;
}

/** The logo plus the brand name in the page's language. */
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
  const { t } = await getI18n();
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <BrandMark className="h-8" />
      <span className={`whitespace-nowrap text-lg font-semibold tracking-tight ${tone === "white" ? "text-white" : "text-ink"} ${nameClassName}`}>
        {t.common.brand}
      </span>
    </span>
  );
}
