import { getI18n } from "@/i18n/rsc";
import { getBranding } from "@/server/branding";
import { imageSrc } from "@/domain/media-ref";

/**
 * The uploaded back-office logo (else the site logo), or, until one is uploaded on the branding page, the
 * brand name set as a wordmark. `className` sets an uploaded logo's height; `wordmarkClassName` the
 * wordmark's width.
 */
export async function BrandMark({ className = "h-11", wordmarkClassName = "w-[7.75rem]" }: { className?: string; wordmarkClassName?: string }) {
  const [{ adminLogo, logo }, { t }] = await Promise.all([getBranding(), getI18n()]);
  const file = adminLogo ?? logo;
  if (!file)
    return (
      <span className={`block max-w-full shrink-0 truncate text-2xl font-black uppercase leading-none tracking-tight text-brand ${wordmarkClassName}`}>
        {t.common.brand}
      </span>
    );
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={imageSrc(file, 320) ?? ""} alt="" className={`w-auto max-w-40 shrink-0 object-contain ${className}`} />;
}

/** The logo plus the brand name in the page's language; the wordmark (no logo uploaded) already spells the name. */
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
