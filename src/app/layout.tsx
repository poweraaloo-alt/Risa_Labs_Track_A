import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RISA Growth Center — CampusFest 2026 (Track A)",
  description:
    "Full-stack attendee growth command center with time-travel snapshots, persistent campaign/task mutations, and AI Growth Analyst.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
