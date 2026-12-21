import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/components/LanguageProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { getServerLocale } from "@/lib/locale-server";
import { getServerTheme } from "@/lib/theme-server";
import { themeDocumentStyle } from "@/lib/themes";
import { htmlLang } from "@/lib/locale";
import { t } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  return {
    title: t(locale, "common.appName"),
    description: t(locale, "common.tagline"),
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getServerLocale();
  const theme = await getServerTheme();
  const { className: themeClassName, style: themeStyle } = themeDocumentStyle(theme);

  return (
    <html className={themeClassName} lang={htmlLang(locale)} style={themeStyle}>
      <body>
        <ThemeProvider initialTheme={theme}>
          <LanguageProvider initialLocale={locale} key={locale}>
            {children}
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
