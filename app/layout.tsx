import type { Metadata } from "next";
import "./globals.css";

const image =
  "https://nisferi.github.io/GoGame-Philosophy/og.png";

export const metadata: Metadata = {
  metadataBase: new URL("https://nisferi.github.io/GoGame-Philosophy/"),
  title: "GoGame Philosophy — игра глубже",
  description:
    "Атмосферная партия Go с философскими цитатами и живой доской.",
  openGraph: {
    title: "GoGame Philosophy",
    description: "Каждый камень оставляет след.",
    type: "website",
    images: [{ url: image, width: 1734, height: 909 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "GoGame Philosophy",
    description: "Играй глубже.",
    images: [image],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
