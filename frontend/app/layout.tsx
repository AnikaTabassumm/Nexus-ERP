import "./globals.css";
export const metadata = { title: "Nexus ERP", description: "ERP and external partner management" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
