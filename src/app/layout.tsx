import type { Metadata } from "next";
import "./globals.css";
import { siteConfig } from "@/lib/site";
import { PwaStatus } from "@/components/pwa-status";
import { ThemeExperience } from "@/components/theme-experience";
import { FloatingSocials } from "@/components/floating-socials";

export const metadata: Metadata = {
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.shortName}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  manifest: "/manifest.json",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Holy Spirit" },
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body><PwaStatus /><ThemeExperience>{children}</ThemeExperience><FloatingSocials /></body>
    </html>
  );
}
