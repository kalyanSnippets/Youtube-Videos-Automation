import { getLogoImage } from "@/lib/logo";

export const dynamic = "force-dynamic";

/**
 * The site logo, used in the admin menu, the public header, the sign-in page and as the browser
 * tab icon. Order: an uploaded logo (Settings → Website), else the YouTube channel's profile
 * picture, else a simple "AK" mark.
 */
const FALLBACK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="c" cx="50%" cy="22%" r="80%"><stop offset="0" stop-color="#d17652"/><stop offset=".5" stop-color="#b4502f"/><stop offset="1" stop-color="#872e21"/></radialGradient></defs><rect width="64" height="64" rx="15" fill="#f9f4ee"/><rect x=".5" y=".5" width="63" height="63" rx="14.5" fill="none" stroke="#221510" stroke-opacity=".12"/><text x="27" y="42" text-anchor="middle" font-family="Ranade,Inter,Arial,sans-serif" font-size="25" font-weight="600" letter-spacing="-.6" fill="#221510">AK</text><circle cx="50" cy="20" r="6" fill="url(#c)"/></svg>`;

const headers = (type: string) => ({
  "content-type": type,
  "cache-control": "public, max-age=3600",
  "netlify-cdn-cache-control": "public, durable, s-maxage=3600, stale-while-revalidate=86400",
});

export async function GET() {
  const logo = await getLogoImage();
  if (logo) return new Response(new Uint8Array(logo.bytes), { headers: headers(logo.type) });
  return new Response(FALLBACK, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=600" } });
}
