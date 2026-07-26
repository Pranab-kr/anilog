import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import "./globals.css";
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
            <SWRProvider>
              {children}
              <Toaster richColors position="bottom-right" />
            </SWRProvider>
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
