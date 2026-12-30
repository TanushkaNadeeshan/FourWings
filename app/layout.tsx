import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Four Wings | Cleaning Operations",
  description: "Site cleaning evidence and photo submissions.",
  icons: {
  icon: "/fourwings-icon.png",
},
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}