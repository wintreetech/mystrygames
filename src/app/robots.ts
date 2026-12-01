import type { MetadataRoute } from "next";
import { siteUrl } from "@/server/config";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/","/admin","/play","/checkout","/profile","/my-cases","/orders","/settings","/wallet","/support","/reset-password","/verify-email"] }, sitemap: new URL("/sitemap.xml", siteUrl()).href };
}
