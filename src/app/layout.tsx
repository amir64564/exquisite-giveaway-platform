import type { Metadata } from "next";
import { Fraunces, JetBrains_Mono, Silkscreen } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CompasCompanion } from "@/components/CompasCompanion";
import { RoleSimulatorDrawer } from "@/components/RoleSimulatorDrawer";
import { FloatingExtras } from "@/components/FloatingExtras";

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const silkscreen = Silkscreen({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-pixel",
  display: "swap",
});

export const metadata: Metadata = {
  title: "EXQUISITE // Giveaway Platform",
  description:
    "Role-weighted NFT & Discord community giveaway platform for EXQUISITE & Compas by HARTO. Discord OAuth2, manual public wallet save, Auto-Join, weighted & manual winner selection.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${jetbrains.variable} ${fraunces.variable} ${silkscreen.variable}`}
    >
      <body className="bg-bg text-cream antialiased selection:bg-terracotta selection:text-bg">
        <StoreProvider>
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
              {children}
            </main>
            <Footer />
          </div>
          <FloatingExtras>
            <RoleSimulatorDrawer />
            <CompasCompanion />
          </FloatingExtras>
        </StoreProvider>
      </body>
    </html>
  );
}
