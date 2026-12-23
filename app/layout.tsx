import type { Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import { AppShell } from "@/components/app-shell";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const themeInitScript = `(function(){try{var key="jiffy-theme";var stored=null;try{stored=window.localStorage.getItem(key);}catch(e){}var theme=stored==="light"||stored==="dark"||stored==="system"?stored:"system";var dark=false;if(theme==="system"){if(typeof window.matchMedia==="function"){try{dark=window.matchMedia("(prefers-color-scheme: dark)").matches;}catch(e){dark=true;}}else{dark=true;}}else{dark=theme==="dark";}var root=document.documentElement;root.classList.add(dark?"dark":"light");root.style.colorScheme=dark?"dark":"light";}catch(e){document.documentElement.classList.add("dark");}})();`;

export const metadata: Metadata = {
  title: "JiffyCRM",
  description: "Customer relationship platform",
  icons: [
    {
      rel: "icon",
      type: "image/svg+xml",
      sizes: "any",
      url: "/jiffy.svg",
    },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <Script id="theme-init" strategy="beforeInteractive">
          {themeInitScript}
        </Script>
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <AppShell>{children}</AppShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
