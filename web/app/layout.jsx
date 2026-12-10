import Script from "next/script";

export const metadata = {
  title: "Crypto.M",
  description: "Crypto.M — spot early crypto movers with the Early Score and practise with paper money.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <meta name="theme-color" content="#0B0E11" />
        <link rel="icon" href="favicon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="apple-touch-icon.png" />
        <link rel="manifest" href="site.webmanifest" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=IBM+Plex+Sans:wght@400;500;600&family=Noto+Sans+TC:wght@400;500;700&display=swap"
          rel="stylesheet"
        />
        <link rel="stylesheet" href="css/app.css?v=20261210" />
      </head>
      <body>
        {children}
        <Script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js" strategy="afterInteractive" />
        <Script src="js/i18n.js?v=20261210" strategy="afterInteractive" />
        <Script src="js/strategy.js?v=20261210" strategy="afterInteractive" />
        <Script src="js/data.js?v=20261210" strategy="afterInteractive" />
        <Script src="js/coin3d.js?v=20261210" strategy="afterInteractive" />
        <Script src="js/app.js?v=20261210" strategy="afterInteractive" />
      </body>
    </html>
  );
}
