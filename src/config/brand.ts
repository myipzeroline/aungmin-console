/**
 * The brand where the branding page cannot reach: the issuer name staff see in their authenticator app
 * for two-step sign-in. Names on screen come from i18n common.brand and the branding page.
 */
export const BRAND = {
  name: "Genz",
  nameLatin: "Genz",
  shortName: "Genz",
  tagline: "หลังบ้าน Genz",
  description: "จัดการสมาชิก ฝาก-ถอน โปรโมชั่น และกิจกรรมของเว็บ Genz",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:5200",
} as const;
