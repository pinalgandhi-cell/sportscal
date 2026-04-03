import type { Metadata } from "next";
import { AppHeader } from "@/components/layout/app-header";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";
import "./globals.css";

export const metadata: Metadata = {
  title: "SportsCal",
  description: "Family sports scheduling for busy multi-team households.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[var(--background)] text-[var(--foreground)]">
        <ServiceWorkerRegister />
        <div className="app-shell min-h-screen">
          <AppHeader />
          {children}
        </div>
      </body>
    </html>
  );
}
