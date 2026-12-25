/**
 * The built-in name, AungMin, the same as the member site's. Staff change the name on the branding page;
 * this shows only where they have not (names on screen: i18n common.brand).
 */
export const BRAND = {
  name: "AungMin",
  nameLatin: "AungMin",
  shortName: "AungMin",
  tagline: "หลังบ้าน AungMin",
  description: "จัดการสมาชิก ฝาก-ถอน โปรโมชั่น และกิจกรรมของเว็บ AungMin",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:5200",
} as const;
