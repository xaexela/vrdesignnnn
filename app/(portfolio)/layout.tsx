import type { Metadata } from "next";
import localFont from "next/font/local";
import "../globals.css";

const wordmarkFont = localFont({
  src: "../fonts/syne-extra.woff2",
  weight: "900",
  display: "swap",
  variable: "--wordmark-font",
});

const bodyFont = localFont({
  src: "../fonts/onest-variable.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--body-font",
});

export const metadata: Metadata = {
  title: "VR Design — портфолио",
  description: "Графический дизайн для стримеров.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru">
      <body className={`${wordmarkFont.variable} ${bodyFont.variable}`}>{children}</body>
    </html>
  );
}
