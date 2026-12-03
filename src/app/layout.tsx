import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BMSP ITAM — IT Asset & Software License Management",
  description:
    "Bangkok MSP Co., Ltd. IT Asset & Software License Management System",
};

export const viewport: Viewport = {
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen text-slate-900 antialiased selection:bg-sky-200/70 selection:text-slate-900">
        {children}
      </body>
    </html>
  );
}
