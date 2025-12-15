import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Template Fácil - Editor de PDF para Radiologia',
  description:
    'Ferramenta profissional para anotações, medições calibradas e carimbos em PDFs radiológicos. Desenvolvido para dentistas e radiologistas.',
  keywords: [
    'radiologia odontológica',
    'editor de PDF',
    'laudo radiológico',
    'tomografia odontológica',
    'medição calibrada',
    'anotação em PDF',
  ],
  authors: [{ name: 'Template Fácil' }],
  openGraph: {
    title: 'Template Fácil - Editor de PDF para Radiologia',
    description: 'Ferramenta profissional para anotações e medições em PDFs radiológicos.',
    type: 'website',
    locale: 'pt_BR',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className="h-screen w-screen">
      <body className={`${inter.className} antialiased h-screen w-screen m-0 p-0 overflow-hidden`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
