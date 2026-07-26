import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import "./globals.css";
import { LenisProvider } from "@/components/lenis-provider";
import { MotionProvider } from "@/components/motion-provider";
import { SWRProvider } from "@/components/swr-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "sonner";

const inter = Inter({subsets:['latin'],variable:'--font-sans'});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AniLog - Track Your Anime Journey",
  description: "A relaxing space to keep track of your favorite anime and manga.",
};

/**
 * Without this, mobile browsers assume a ~980px desktop layout and scale the
 * whole page down — every responsive breakpoint in the app is bypassed and
 * text renders unreadably small on a phone.
 *
 * `maximumScale`/`userScalable` are deliberately left at their defaults so
 * pinch-zoom keeps working; blocking it is an accessibility failure.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          themes={[
            "light",
            "dark",
            "catppuccin",
            "tokyo-night",
            "dracula",
            "nord",
            "kanagawa",
            "rose-pine",
            "everforest",
            "gruvbox",
          ]}
          enableSystem={false}
          disableTransitionOnChange
        >
          <MotionProvider>
            <LenisProvider>
              <SWRProvider>
                {children}
                <Toaster richColors position="bottom-right" />
              </SWRProvider>
            </LenisProvider>
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
