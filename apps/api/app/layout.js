import "./globals.css";

export const metadata = {
  title: "Fluency Activator — Admin Studio",
  description: "Curriculum, student enrollment, and content versioning studio for Fluency Activator.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
