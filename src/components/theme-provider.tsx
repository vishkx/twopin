import { useConfig } from "@/contexts/ConfigContext";
import { useEffect } from "react";

interface ThemeProviderProps {
  children: React.ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const { config, setConfig } = useConfig();
  const { theme } = config;

  const shadowContainer = config?.shadowRoot?.getElementById(
    "chatbot-shadow-container"
  );

  useEffect(() => {
    if (shadowContainer) {
      if (theme.mode === "dark") {
        shadowContainer.classList.add("dark");
      } else {
        shadowContainer.classList.remove("dark");
      }
    }
  }, [theme.mode, shadowContainer]);

  return <>{children}</>;
}
