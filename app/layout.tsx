import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "O/X 한글·숫자 퀴즈",
  description: "5살 아이를 위한 한글·숫자 O/X 퀴즈",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="h-full">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@700;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
