import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Radar de Compras | Smart Price Monitoring Dashboard",
  description:
    "Demonstração interativa de histórico, metas de compra e análise de preços.",
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
