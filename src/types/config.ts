import { ChatSize, ChatPosition } from "@/components/ui/chat/expandable-chat";

export interface ConfigType {
  containerId: string;
  theme: {
    mode: 'light' | 'dark';
  };
  position: ChatPosition;
  initialMessage: string;
  size: ChatSize;
  features: {
    toggleTheme: boolean;
    voiceInput: boolean;
    attachFiles: boolean;
  };
  api: {
    sessionId: string;
    url: string;
    token: string;
    upload_url: string | null;
    session_chat_history_url: string | null;
  };
  shadowRoot?: ShadowRoot | null;
  isHome?: boolean;
} 