import type { Metadata } from "next";
import { ThemeInitScript } from "@/components/ThemeInitScript";
import "./globals.css";

export const metadata: Metadata = {
  title: "QuanLyThuChi — Quản lý Thu Chi & Mục tiêu Cá nhân",
  description:
    "Ứng dụng quản lý thu chi cá nhân kết hợp quản lý mục tiêu: ví, danh mục, giao dịch, báo cáo và theo dõi tiến độ mục tiêu.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <ThemeInitScript />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">{children}</body>
    </html>
  );
}
