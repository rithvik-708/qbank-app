import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "QBank",
  description: "Private exam-grade question bank",
  robots: { index: false, follow: false },
};

// Light by default; a saved "dark" preference is applied before paint.
const themeScript = `try{if(localStorage.getItem('qb-theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
