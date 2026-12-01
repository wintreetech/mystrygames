import type { MetadataRoute } from "next";
import { categories } from "@/content/model";
import { listCases } from "@/server/catalog";
import { siteUrl } from "@/server/config";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes = ["/","/discover","/cases","/how-it-works","/credits","/detective-club","/about","/faq","/contact","/help",
    ...categories.map(item => `/categories/${item.slug}`), ...(await listCases(true)).map(item => `/cases/${item.slug}`)];
  return routes.map(route => ({ url: new URL(route, siteUrl()).href }));
}
