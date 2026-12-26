import './globals.css';

export const metadata = { title: 'Alizay Baking', robots: { index: false } }; // not for Google until the website is finished
export const viewport = { width: 'device-width', initialScale: 1 };

const RootLayout = ({ children }) => (
  <html lang="en">
    <body>{children}</body>
  </html>
);

export default RootLayout;
