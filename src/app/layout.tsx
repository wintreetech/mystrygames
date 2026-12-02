import type { Metadata } from "next";
import { cookies } from "next/headers";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "@fontsource-variable/inter";
import "@fontsource/ibm-plex-mono/400.css";
import "@xyflow/react/dist/style.css";
import { Footer, Header } from "@/components/navigation";
import { siteUrl } from "@/server/config";
import "./globals.css";
import "./adventure.css";
import "./field-game.css";
import "./game-shell.css";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: "MysteryVault · The Interactive Mystery Club", template: "%s · MysteryVault" },
  description: "Explore original interactive mysteries. Examine evidence, interview suspects, solve puzzles, and uncover the truth.",
  openGraph: { type: "website", images: [{ url: "/adventure/field-office.webp", alt: "A detective’s desk with a lamp, magnifying glass and case file" }] },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const theme = (await cookies()).get("mv-theme")?.value === "light" ? "light" : "dark";
  return <html lang="en" data-theme={theme} data-scroll-behavior="smooth"><body><a className="skip-link" href="#main">Skip to content</a><Header/><main id="main">{children}</main><Footer/></body></html>;
}
