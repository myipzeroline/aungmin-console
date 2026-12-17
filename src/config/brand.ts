/**
 * The neutral built-in name, the same as the member site's. Staff change the name on the branding page;
 * this shows only where they have not (names on screen: i18n common.brand).
 */
export const BRAND = {
  name: "GameHub",
  nameLatin: "GameHub",
  shortName: "GameHub",
  tagline: "หลังบ้าน GameHub",
  description: "จัดการสมาชิก ฝาก-ถอน โปรโมชั่น และกิจกรรมของเว็บ GameHub",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:5200",
} as const;
