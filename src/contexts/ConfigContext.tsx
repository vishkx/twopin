import { createContext, useContext, useState } from 'react';
import type { ConfigType } from '../types/config';

const defaultConfig: ConfigType = {
  containerId: "chatbot-container",
  theme: {
    mode: "light"
  },
  position: "bottom-right",
  initialMessage: "Hello! I'm the AI assistant. How can I help you today?",
  size: "md",
  features: {
    toggleTheme: true,
    voiceInput: true,
    attachFiles: true
  },
  api: {
    url: ":url",
    token: ":token",
    sessionId: ":sessionId",
    upload_url: null,
    session_chat_history_url: null
  }
};

const ConfigContext = createContext<{ config: ConfigType; setConfig: React.Dispatch<React.SetStateAction<ConfigType>> } | undefined>(undefined);

export function ConfigProvider({ config = {}, children }: { config?: Partial<ConfigType>; children: React.ReactNode }) {
  const [currentConfig, setConfig] = useState<ConfigType>({
    ...defaultConfig,
    ...config,
    api: {
      ...defaultConfig.api,
      ...config.api
    },
    features: {
      ...defaultConfig.features,
      ...config.features
    },
    theme: {
      ...defaultConfig.theme,
      ...config.theme
    }
  });

  return (
    <ConfigContext.Provider value={{ config: currentConfig, setConfig }}>
      {children}
    </ConfigContext.Provider>
  );
}

export function useConfig() {
  const context = useContext(ConfigContext);
  if (context === undefined) {
    throw new Error('useConfig must be used within a ConfigProvider');
  }
  return context;
} 