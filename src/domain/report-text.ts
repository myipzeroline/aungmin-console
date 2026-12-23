import { maskPhone } from "./banks";

/** Small texts the reports show: what a browser was, and what someone typed, masked. */

/** A user agent as staff read it: the system and the app or browser ("Android · Chrome", "iOS · LINE"). */
export function deviceOf(ua: string | null | undefined): string {
  if (!ua) return "-";
  const os = /iPhone|iPad|iPod/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS X/.test(ua)
          ? "Mac"
          : /Linux/.test(ua)
            ? "Linux"
            : null;
  // The in-app browsers first: they also say Safari or Chrome.
  const app = /\bLine\//.test(ua)
    ? "LINE"
    : /FBAN|FBAV/.test(ua)
      ? "Facebook"
      : /\bEdgA?\//.test(ua)
        ? "Edge"
        : /CriOS|Chrome\//.test(ua)
          ? "Chrome"
          : /FxiOS|Firefox\//.test(ua)
            ? "Firefox"
            : /Safari\//.test(ua)
              ? "Safari"
              : null;
  return os || app ? [os, app].filter(Boolean).join(" · ") : ua.slice(0, 40);
}

/** What someone typed to sign in, for staff who may not contact members: a phone number masked as one, anything else cut. */
export function maskTyped(typed: string | null | undefined): string {
  if (!typed) return "-";
  if (/^\d{9,10}$/.test(typed)) return maskPhone(typed);
  return typed.length <= 3 ? "•••" : `${typed.slice(0, 2)}•••${typed.slice(-1)}`;
}
