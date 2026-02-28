import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI Coding Agent Dashboard",
  description: "AI-powered code changes dashboard",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          padding: 0,
          fontFamily:
            "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Inter', system-ui, sans-serif",
          WebkitFontSmoothing: "antialiased",
          overflow: "hidden",
        }}
      >
        {children}
      </body>
    </html>
  );
}
