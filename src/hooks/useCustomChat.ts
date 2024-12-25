import { useState, useCallback, useEffect } from 'react';
import axios from 'axios';
import { useConfig } from '@/contexts/ConfigContext';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  files?: {
    url: string;
    type: string;
    name: string;
    size: number;
  }[];
}

interface UseCustomChatProps {
  onResponse?: (response: any) => void;
  onError?: (error: any) => void;
}

interface ApiResponse {
  meta: {
    status: boolean;
    message: string;
  };
  data: {
    error: null | string;
    messages: string[];
    logs: {
      node: {
        [key: string]: {
          value: {
            data: any;
          };
        };
      };
    };
  };
}

export function useCustomChat({ onResponse, onError }: UseCustomChatProps = {}) {
  const { config, setConfig } = useConfig();
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: config?.initialMessage
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const fetchChatHistory = async () => {
      if (!config?.api?.session_chat_history_url) return;

      try {
        const { data: response } = await axios.get(
          config.api.session_chat_history_url,
          {
            headers: {
              'Token': config.api.token,
              'Content-Type': 'application/json',
              'Accept': 'application/json',
            }
          }
        );

        if (response.meta.status && response.data.length > 0) {
          const historyMessages = response?.data?.reverse().flatMap(item => {
            const messages = Array.isArray(item.message) ? item.message : [item.message];
            return messages.map(message => ({
              role: item.type === 'ai' ? 'assistant' : 'user',
              content: message
            }));
          });
          
          setMessages([
            {
              role: 'assistant',
              content: config?.initialMessage
            },
            ...historyMessages
          ]);
        }
      } catch (error) {
        console.error('Failed to fetch chat history:', error);
      }
    };

    fetchChatHistory();
  }, [config?.api?.session_chat_history_url, config?.api?.token, config?.initialMessage]);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
  };

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>, files?: Message['files']) => {
      e.preventDefault();
      if (!input.trim()) return;

      setIsLoading(true);
      
      setInput('');

      try {
        const { data: apiResponse } = await axios.post<ApiResponse>(
          config.api.url,
          {
            "data": {
                "session_id": config?.api?.sessionId,
                "message": input,
                "extra_details": {
                  "files": files
                }
            }
          },
          {
            headers: {
              // 'Authorization': `Bearer ${config.api.token}`,
              'Token': config.api.token,
              'Content-Type': 'application/json',
              'Accept': 'application/json, text/plain, */*',
            }
          }
        );

        if (apiResponse.meta.status && apiResponse.data.messages?.length > 0) {
          const newMessages = apiResponse.data.messages.map(content => ({
            role: 'assistant' as const,
            content
          }));
          
          setMessages(prev => [...prev, ...newMessages]);
          onResponse?.(apiResponse);
        } else if (apiResponse.data.error) {
          throw new Error(apiResponse.data.error);
        }
      } catch (error) {
        console.error('Chat error:', error);
        onError?.(error);
      } finally {
        setIsLoading(false);
      }
    },
    [input, onResponse, onError, config.api]
  );

  return {
    messages,
    setMessages,
    input,
    handleInputChange,
    handleSubmit,
    isLoading,
  };
} 