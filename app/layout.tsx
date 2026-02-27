import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Daytona AI Changes",
  description: "AI-powered code changes via Daytona and GitHub",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, -apple-system, sans-serif" }}>
        {children}
      </body>
    </html>
  );
}
