import type { Metadata, Viewport } from "next";
import { firm } from "@/firm.config";
import "./globals.css";

export const metadata: Metadata = {
  title: `Law Firm Assistant · ${firm.name} (demo)`,
  description: "Demo: AI prepares first-pass paperwork and a person reviews every item.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        {/* Shown on every page. */}
        <aside aria-label="Demo notice">
          <p className="demo-notice">
            <strong>Demo only.</strong> Do not enter real client information.
          </p>
        </aside>
        <main id="main" className="app">
          {children}
        </main>
      </body>
    </html>
  );
}
