import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { LenisProvider } from "@/components/lenis-provider";
import { MotionProvider } from "@/components/motion-provider";
import { SWRProvider } from "@/components/swr-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "sonner";

/*
 * Geist Sans carries the interface and headings; Geist Mono carries counts,
 * eyebrow labels and timestamps. Inter used to sit alongside these as
 * `--font-sans` while Geist was `--font-display` — a third download for two
 * faces that look alike at every size. Dropping it removes a render-blocking
 * font and gives the type an actual pairing. See the note in `globals.css`.
 */
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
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
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <body className="font-sans antialiased">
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
