import type { Metadata, Viewport } from "next";
import { Pixelify_Sans, Silkscreen } from "next/font/google";
import "./globals.css";

const pixelify = Pixelify_Sans({ variable: "--font-pixelify", subsets: ["latin"] });
const silkscreen = Silkscreen({ variable: "--font-silkscreen", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "Gursewak Singh | Full Stack Developer",
  description:
    "Next.js / MERN stack developer building fast, scalable web apps: flight booking portals, travel CRMs and more.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eeeeee" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0e10" },
  ],
};

// Runs before first paint: saved choice, else the OS setting. Prevents a flash of the wrong theme.
const noFlash = `try{var t=localStorage.getItem("theme");if(t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${pixelify.variable} ${silkscreen.variable} antialiased`}
    >
      <head>
        {/* Must be a plain inline <script> so it runs synchronously before first paint.
            (next/script beforeInteractive is queued until Next boots, which can flash.)
            React logs a dev-only "script tag" notice for this; it already ran from the HTML. */}
        <script dangerouslySetInnerHTML={{ __html: noFlash }} />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}
