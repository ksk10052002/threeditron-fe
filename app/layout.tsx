import "./globals.css";
import { AuthProvider } from "./context/AuthContext";
import { Toaster } from "react-hot-toast";
import Navbar from "./components/navbar";
import Footer from "./components/footer";
import Socials from "./components/Socials/page";
import StorefrontFrame from "./components/StorefrontFrame";
import type { Metadata } from "next";
import { SiteFeaturesProvider } from "./context/SiteFeaturesContext";
import { siteFeatures } from "@/lib/site-features";

// export const metadata: Metadata = {
//   title: "THREEDITRON | 3D Printing Services",
//   description: "Professional 3D Printing, Prototyping and Engineering Solutions.",
// };

export const metadata: Metadata = {
  metadataBase: new URL("https://www.threeditron.com"),
  title: {
    default: "THREEDITRON | Online 3D Printing Services in India",
    template: "%s | THREEDITRON",
  },

  description:
    "Professional Online 3D Printing Services in India. Upload your STL file, get instant quotes, rapid prototyping, product development, FDM printing, engineering models, and custom manufacturing.",
  keywords: [
    "3D Printing",
    "3D Printing India",
    "Online 3D Printing",
    "Rapid Prototyping",
    "STL Printing",
    "PLA Printing",
    "ABS Printing",
    "PETG Printing",
    "Engineering Prototype",
    "Product Development",
    "Custom 3D Printing",
  ],
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "THREEDITRON | 3D Printing Services",

    description: "Professional 3D Printing and Rapid Prototyping Solutions.",

    siteName: "THREEDITRON",

    images: [
      {
        url: "/images/main-logo.png",
        width: 1200,
        height: 630,
      },
    ],

    locale: "en_IN",
    type: "website",
  },

  // icons: {
  //   icon: "/favicon.ico",
  //   apple: "/apple-touch-icon.png",
  //   shortcut: "/favicon.ico",
  // },

  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icon.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
    shortcut: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <AuthProvider>
      <html lang="en">
        <head>
          {/* return (
          <html lang="en">
            <head> */}

          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "LocalBusiness",
                name: "THREEDITRON",
                url: "https://www.threeditron.com",
                logo: "https://www.threeditron.com/images/main-logo.png",
                address: {
                  "@type": "PostalAddress",
                  addressCountry: "IN",
                  addressLocality: "Jamshedpur",
                  addressRegion: "Jharkhand",
                  postalCode: "831009",
                  streetAddress:
                    "Ground Floor, House No. 158, Gandhi Nagar, 10 No. Basti, near T.O.P Sidhgora, Krishna Road",
                },
              }),
            }}
          />
        </head>
        <body className="antialiased bg-white">
          <SiteFeaturesProvider features={siteFeatures()}>
          <Toaster
            position="top-center"
            toastOptions={{
              style: {
                background: "#111",
                color: "#fff",
                border: "1px solid #eab308",
              },
            }}
            reverseOrder={false}
          />
          <StorefrontFrame header={<Navbar />} footer={<Footer />} socials={<Socials />}>
            {children}
          </StorefrontFrame>
          </SiteFeaturesProvider>
        </body>
      </html>
    </AuthProvider>
  );
}
