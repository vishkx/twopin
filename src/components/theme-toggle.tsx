"use client";

import { MoonIcon, SunIcon } from "@radix-ui/react-icons";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useConfig } from "@/contexts/ConfigContext";

export function ThemeToggle() {
  const { config, setConfig } = useConfig();
  const { shadowRoot, theme: configTheme } = config;
  const container = shadowRoot?.getElementById('chatbot-shadow-container');
  const [theme, setTheme] = useState<'light' | 'dark'>(configTheme.mode);

  // useEffect(() => {
  //   // Initialize theme based on container class
  //   const isDark = container?.classList.contains('dark');
  //   setTheme(isDark ? 'dark' : 'light');
  // }, [container]);

  useEffect(() => {
    const isDark = configTheme?.mode === 'dark';
    setTheme(isDark ? 'dark' : 'light');
  }, [configTheme?.mode]);

  const toggleTheme = () => {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);
    
    setConfig({ ...config, theme: { mode: newTheme } });
  };

  return (
    <Button
      variant="outline"
      size="sm"
      className="px-2"
      onClick={toggleTheme}
      aria-label="Toggle theme"
    >
      <SunIcon className="size-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <MoonIcon className="absolute size-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
    </Button>
  );
} 