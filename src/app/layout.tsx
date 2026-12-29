import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { PwaRegister } from "@/components/PwaRegister";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: {
    default: "VINO Vœux — Cartes de vœux personnalisées | Ministère VINO-ESVI",
    template: "%s · VINO Vœux",
  },
  description:
    "Application web progressive de création et de distribution de vœux personnalisés : campagnes, liens individuels, paroles bibliques, médias et ambiance musicale. Auteur : Guy Landry Toukpo-Berger, ministère VINO-ESVI (Vie Nouvelle Espérance Vivante).",
  manifest: "/manifest.webmanifest",
  applicationName: "VINO Vœux",
  authors: [{ name: "Guy Landry Toukpo-Berger", url: "/" }],
  creator: "Ministère VINO-ESVI — Vie Nouvelle Espérance Vivante",
  keywords: [
    "vœux",
    "carte de vœux",
    "VINO-ESVI",
    "versets bibliques",
    "WhatsApp",
    "PWA",
    "ministère",
  ],
  icons: {
    icon: [
      { url: "/branding/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/branding/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/branding/apple-touch-icon.png", sizes: "180x180" }],
  },
  openGraph: {
    title: "VINO Vœux — Ministère VINO-ESVI",
    description:
      "Créez une campagne de vœux, générez un lien personnel pour chaque destinataire et partagez-le sur WhatsApp.",
    type: "website",
    locale: "fr_FR",
  },
};

export const viewport: Viewport = {
  themeColor: "#04060d",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Jost:wght@300;400;500;600&display=swap"
          rel="stylesheet"
        />
        <link rel="apple-touch-icon" href="/branding/apple-touch-icon.png" />
      </head>
      <body className="bg-cosmos min-h-screen antialiased">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
