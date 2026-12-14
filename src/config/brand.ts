/**
 * The brand where the branding page cannot reach: the issuer name staff see in their authenticator app
 * for two-step sign-in. Names on screen come from i18n common.brand and the branding page.
 */
export const BRAND = {
  name: "Kick789",
  nameLatin: "Kick789",
  shortName: "Kick789",
  tagline: "หลังบ้าน Kick789",
  description: "จัดการสมาชิก ฝาก-ถอน โปรโมชั่น และกิจกรรมของเว็บ Kick789",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
} as const;
