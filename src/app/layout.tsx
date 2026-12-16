import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "QBank",
  description: "Private exam-grade question bank",
  robots: { index: false, follow: false },
};

// Dark by default; a saved "light" preference is applied before paint.
const themeScript = `try{if(localStorage.getItem('qb-theme')==='light')document.documentElement.classList.remove('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
