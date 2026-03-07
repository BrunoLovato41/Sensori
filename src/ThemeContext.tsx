import { useTheme } from "@/components/theme-provider";
import { useEffect } from "react";
import React from "react";

export type Theme = "dark" | "light";

/**
 * Hook unificado — usa o useTheme do shadcn internamente e
 * sincroniza data-theme no <html> para compatibilidade com o CSS da landing.
 */
export const useThemeContext = () => {
  const { theme, setTheme } = useTheme();

  // shadcn pode retornar "system" — normalize para light/dark
  const resolved: Theme = theme === "dark" ? "dark" : "light";

  // Sempre que o tema mudar (via shadcn), sincroniza o data-theme
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", resolved);
  }, [resolved]);

  return {
    theme: resolved,
    toggleTheme: () => setTheme(resolved === "dark" ? "light" : "dark"),
  };
};

// ThemeProvider pass-through — mantido para não quebrar App.tsx
export const ThemeProvider = ({ children }: { children: React.ReactNode }) =>
  React.createElement(React.Fragment, null, children);
