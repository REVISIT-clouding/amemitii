import { Marcellus, Cormorant_Garamond, DM_Sans } from "next/font/google";
import "./globals.css";

const marcellus = Marcellus({ weight: "400", subsets: ["latin"], variable: "--f-head" });
const cormorant = Cormorant_Garamond({ weight: ["500", "600"], subsets: ["latin"], variable: "--f-logo" });
const dmSans = DM_Sans({ weight: ["400", "500", "700"], subsets: ["latin"], variable: "--f-body" });

export const metadata = {
  title: "Amenitii | AI room makeovers for furniture businesses",
  description:
    "Let your customers upload a photo of their room and see it redesigned in your style range. Capture the lead on WhatsApp.",
};

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${marcellus.variable} ${cormorant.variable} ${dmSans.variable}`}>
      <body>{children}</body>
    </html>
  );
}