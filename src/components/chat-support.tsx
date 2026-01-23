"use client";
import {
  ChatBubble,
  ChatBubbleAction,
  ChatBubbleActionWrapper,
  ChatBubbleAvatar,
  ChatBubbleMessage,
} from "@/components/ui/chat/chat-bubble";
import { ChatInput } from "@/components/ui/chat/chat-input";
import { ChatMessageList } from "@/components/ui/chat/chat-message-list";
import {
  ExpandableChat,
  ExpandableChatBody,
  ExpandableChatFooter,
  ExpandableChatHeader,
} from "@/components/ui/chat/expandable-chat";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { useConfig } from '@/contexts/ConfigContext';
import { useCustomChat } from "@/hooks/useCustomChat";
import { motion } from "framer-motion";
import { Check, Copy, CornerDownLeft, Mic, MicOff, Paperclip, RefreshCcw, ThumbsDown, ThumbsUp, X } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import rehypeMathjax from "rehype-mathjax";
import remarkGfm from "remark-gfm";
import rehypeRaw from 'rehype-raw';
import CodeDisplayBlock from "./code-display-block";
import { ThemeToggle } from "./theme-toggle";
import { Button } from "./ui/button";
import { siteConfig } from "@/config";

import { cn, formatFileSize, getFileIcon, getFileStyles, isHTML, isMarkdown } from "@/lib/utils";

import { v4 as uuidv4 } from 'uuid';
import DOMPurify from 'dompurify';

declare global {
  interface Window {
    webkitSpeechRecognition: new () => SpeechRecognition;
  }
}

// Add new interface for file state
interface FileWithStatus {
  file: File;
  status: 'uploading' | 'done' | 'error';
  url?: string;
  type: string;
  name: string;
  size: number;
}

// Add file URL to the message interface (if not already defined)
interface Message {
  role: 'user' | 'assistant';
  content: string;
  files?: {
    url: string;
    type: string;
    name: string;
    size: number;
  }[];
  reaction?: MessageReaction;
}

// Add these interfaces at the top with other interfaces
interface MessageReaction {
  type: 'like' | 'dislike' | null;
}

// Add these type definitions at the top of your file
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionError extends Event {
  error: string;
  message: string;
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  onstart: (event: Event) => void;
  onresult: (event: SpeechRecognitionEvent) => void;
  onerror: (event: SpeechRecognitionError) => void;
  onend: (event: Event) => void;
  start: () => void;
  stop: () => void;
}

// Add this before the ChatSupport component
const actionIcons = [
  { icon: ThumbsUp, type: 'like', tooltip: siteConfig.actions.like },
  { icon: ThumbsDown, type: 'dislike', tooltip: siteConfig.actions.dislike },
  { icon: Copy, type: 'copy', tooltip: siteConfig.actions.copy }
];

// Memoize expensive components and functions
const FileIcon = React.memo(({ type }: { type: string }) => {
  const Icon = getFileIcon(type);
  return <Icon className="size-4" />;
});

// Memoize the action icons to prevent unnecessary re-renders
const ActionButtons = React.memo(({
  index,
  content,
  reaction,
  copiedMessageId,
  onReaction,
  onCopy
}: {
  index: number;
  content: string;
  reaction?: MessageReaction;
  copiedMessageId: number | null;
  onReaction: (index: number, type: 'like' | 'dislike') => void;
  onCopy: (content: string, index: number) => void;
}) => (
  <ChatBubbleActionWrapper>
    {actionIcons.map(({ icon: Icon, type, tooltip }) => (
      <ChatBubbleAction
        key={type}
        icon={
          type === 'copy' && copiedMessageId === index ? (
            <Check className="size-3.5 text-green-500" />
          ) : (
            <Icon className={`size-3.5 transition-colors ${reaction?.type === type
                ? 'text-primary'
                : 'text-muted-foreground hover:text-primary'
              }`} />
          )
        }
        onClick={() => {
          if (type === 'copy') {
            onCopy(content, index);
          } else if (type === 'like' || type === 'dislike') {
            onReaction(index, type);
          }
        }}
        className={`h-2 w-2 rounded-full hover:bg-muted/80 transition-colors
          ${reaction?.type === type ? 'bg-muted' : ''}
          ${type === 'copy' && copiedMessageId === index ? 'bg-muted' : ''}`}
        title={tooltip}
      />
    ))}
  </ChatBubbleActionWrapper>
));

// Memoize the file preview component
const FilePreview = React.memo(({ file, status, onRemove, index }: {
  file: FileWithStatus;
  status: string;
  onRemove: (index: number) => void;
  index: number;
}) => {
  const styles = getFileStyles(file.type);
  const isImage = file.type.startsWith('image/');

  return (
    <div
      key={index}
      className="shrink-0 relative group"
    >
      <div className="relative w-14 h-14 rounded-lg bg-accent/40">
        {/* Loading and Error Overlays */}
        {status === 'uploading' && (
          <div className="absolute inset-0 bg-background/80 flex items-center justify-center rounded-lg z-10">
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-primary border-t-transparent" />
          </div>
        )}
        {status === 'error' && (
          <div className="absolute inset-0 bg-destructive/20 flex items-center justify-center rounded-lg z-10">
            <X className="size-4 text-destructive" />
          </div>
        )}

        {/* File Preview */}
        {isImage ? (
          <>
            <img
              src={URL.createObjectURL(file.file)}
              alt={file.name}
              className="h-full w-full object-cover rounded-lg"
              onLoad={() => URL.revokeObjectURL(URL.createObjectURL(file.file))}
            />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-all duration-200 flex items-end p-1 rounded-lg">
              <span className="text-[10px] text-white truncate w-full text-center">
                {file.name.length > 15
                  ? file.name.substring(0, 15) + '...'
                  : file.name}
              </span>
            </div>
          </>
        ) : (
          <div className={`h-full w-full flex flex-col items-center justify-center rounded-lg p-1.5 ${styles.bg}`}>
            <FileIcon type={file.type} />
            <div className="flex flex-col items-center">
              <span className="text-[8px] font-medium truncate w-full text-center">
                {file.name.length > 12
                  ? file.name.substring(0, 12) + '...'
                  : file.name}
              </span>
              <span className="text-[8px] text-muted-foreground">
                {formatFileSize(file.size)}
              </span>
            </div>
          </div>
        )}

        {/* Remove Button */}
        <button
          type="button"
          onClick={() => onRemove(index)}
          className="absolute -top-1 -right-1 size-4 rounded-full bg-background shadow-sm hover:bg-accent flex items-center justify-center border transition-colors z-20"
          aria-label="Remove file"
        >
          <X className="size-2.5" />
        </button>
      </div>
    </div>
  );
});

export default function ChatSupport() {
  const { config, setConfig } = useConfig();
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<FileWithStatus[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const [transcript, setTranscript] = useState("");
  const [messageReactions, setMessageReactions] = useState<{ [key: number]: MessageReaction }>({});
  const [copiedMessageId, setCopiedMessageId] = useState<number | null>(null);

  const createNewSession = React.useCallback((sessionId?: string) => {
    const newSessionId = sessionId || uuidv4().slice(0, 8);
    setConfig(prevConfig => ({
      ...prevConfig,
      api: {
        ...prevConfig.api,
        sessionId: newSessionId,
        upload_url: `${prevConfig.api.url}/${newSessionId}/file_upload`,
        session_chat_history_url: `${prevConfig.api.url}/${newSessionId}/chat_history`
      }
    }));
  }, [setConfig]);

  useEffect(() => {
    if (config.api.sessionId && config.api.sessionId !== ":sessionId") {
      createNewSession(config.api.sessionId);
    } else {
      createNewSession();
    }
  }, [config.api.sessionId, createNewSession]);

  const {
    messages,
    setMessages,
    input,
    handleInputChange,
    handleSubmit,
    isLoading,
  } = useCustomChat({
    onResponse(response) {
      if (response.meta.status) {
        setIsGenerating(false);
        setError(null);
      } else {
        setIsGenerating(false);
        setError(response.meta.message || siteConfig.errors.genericError);
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: response.meta.message || siteConfig.errors.genericError
        }]);
      }
    },
    onError(error) {
      setIsGenerating(false);
      const errorMessage = error?.message || siteConfig.errors.sendError;
      setError(errorMessage);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: errorMessage
      }]);
    },
  });

  const messagesRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    if (error) {
      console.log("🚀 ~ ChatSupport ~ error:", error)
    }
  }, [error]);

  // Optimize handlers with useCallback
  const handleReaction = React.useCallback((index: number, type: 'like' | 'dislike') => {
    setMessageReactions(prev => ({
      ...prev,
      [index]: {
        type: prev[index]?.type === type ? null : type
      }
    }));
  }, []);

  const handleCopyWithFeedback = React.useCallback(async (content: string, messageId: number) => {
    try {
      setCopiedMessageId(messageId);
      await navigator.clipboard.writeText(content);
      setTimeout(() => setCopiedMessageId(null), 2000);
    } catch (err) {
      console.error('Failed to copy text:', err);
    }
  }, []);

  const handleFileSelect = React.useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      const filesWithStatus: FileWithStatus[] = files.map(file => ({
        file,
        status: 'uploading',
        type: file.type,
        name: file.name,
        size: file.size
      }));
      setSelectedFiles(prev => [...prev, ...filesWithStatus]);
      if (e.target) e.target.value = '';

      for (let i = 0; i < files.length; i++) {
        try {
          const formData = new FormData();
          formData.append('file', files[i]);

          const response = await fetch(
            config?.api?.upload_url || '',
            {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${config?.api?.token || ''}`,
              },
              body: formData,
            }
          );

          const data = await response.json();

          if (data.meta.status) {
            setSelectedFiles(prev => prev.map((fileState) => {
              if (fileState.file === files[i]) {
                return {
                  ...fileState,
                  status: 'done',
                  url: data.data.url,
                  type: fileState.file.type,
                  name: fileState.file.name,
                  size: fileState.file.size
                };
              }
              return fileState;
            }));
          } else {
            throw new Error(data.meta.message);
          }
        } catch (error) {
          console.log("🚀 ~ handleFileSelect ~ error:", error)
          setSelectedFiles(prev => prev.map((fileState) => {
            if (fileState.file === files[i]) {
              return {
                ...fileState,
                status: 'error',
                type: fileState.file.type,
                name: fileState.file.name,
                size: fileState.file.size
              };
            }
            return fileState;
          }));
        }
      }
    }
  }, [config?.api?.upload_url, config?.api?.token]);

  const removeFile = (indexToRemove: number) => {
    setSelectedFiles(prev => prev.filter((_, index) => index !== indexToRemove));
  };

  const handlePaperclipClick = () => {
    fileInputRef.current?.click();
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Stop recording if active and clear transcript
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
      setTranscript(""); // Clear the transcript
      handleInputChange({ // Clear the input field
        target: { value: "" }
      } as React.ChangeEvent<HTMLTextAreaElement>);
    }

    setIsGenerating(true);

    // Get successfully uploaded files with metadata
    const fileUrls = selectedFiles
      .filter(f => f.status === 'done' && f.url)
      .map(f => ({
        url: f.url as string,
        type: f.type,
        name: f.name,
        size: f.size
      }));

    console.log('Files to be attached:', fileUrls); // Debug log

    // Create a single message with both text and files
    const newMessage: Message = {
      role: 'user',
      content: input,
      files: fileUrls.length > 0 ? fileUrls : undefined
    };

    console.log('New message with files:', newMessage); // Debug log

    // Update messages state with the new message
    setMessages(prev => {
      const updatedMessages = [...prev, newMessage];
      console.log('Updated messages:', updatedMessages); // Debug log
      return updatedMessages;
    });

    setSelectedFiles([]);

    // Pass the files data to handleSubmit
    handleSubmit(e, fileUrls);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (isGenerating || isLoading || !input) return;
      setIsGenerating(true);
      onSubmit(e as unknown as React.FormEvent<HTMLFormElement>);
    }
  };

  const handleVoiceInput = () => {
    if (!isRecording) {
      if (!('webkitSpeechRecognition' in window)) {
        alert(siteConfig.errors.speechNotSupported);
        return;
      }

      const SpeechRecognition = window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;

      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onstart = () => {
        setIsRecording(true);
        setTranscript(input);
        handleInputChange({
          target: { value: "" }
        } as React.ChangeEvent<HTMLTextAreaElement>);
      };

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        const currentTranscript = Array.from(event.results)
          .map(result => result[0].transcript)
          .join('');

        handleInputChange({
          target: { value: currentTranscript }
        } as React.ChangeEvent<HTMLTextAreaElement>);
      };

      recognition.onerror = (event: SpeechRecognitionError) => {
        console.error('Speech recognition error:', event.error);
        setIsRecording(false);
        handleInputChange({
          target: { value: transcript }
        } as React.ChangeEvent<HTMLTextAreaElement>);
      };

      recognition.onend = () => {
        setIsRecording(false);
      };

      recognition.start();
    } else {
      recognitionRef.current?.stop();
      setIsRecording(false);
    }
  };

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const MemoizedMessageList = React.useMemo(() => (
      <ChatMessageList ref={messagesRef} messagesLength={messages.length} className="bg-muted/25 w-full">
        {messages.map((message, index) => (
          <motion.div
            key={index}
            layout={false}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{
              once: true,
              margin: "-50px"
            }}
            transition={{
              duration: 0.2
            }}
            style={{ willChange: 'transform, opacity' }}
            className="flex flex-col gap-2"
          >
            <ChatBubble variant={message.role === "user" ? "sent" : "received"}>
              <ChatBubbleAvatar
                src=""
                fallback={message.role === "user" ? siteConfig.avatars.user : siteConfig.avatars.assistant}
              />
              <ChatBubbleMessage className="text-sm w-full">
                {isHTML(message.content) ? (
                  <div 
                    dangerouslySetInnerHTML={{ 
                      __html: DOMPurify.sanitize(message.content, {
                        ADD_TAGS: ['math', 'mrow', 'mi', 'mo', 'mtext', 'annotation', 'semantics', 'mspace'],
                        ADD_ATTR: ['xmlns', 'encoding', 'definitionURL', 'class'],
                        ALLOWED_TAGS: [
                          'p', 'br', 'b', 'i', 'em', 'strong', 'a', 'ul', 'ol', 'li', 
                          'code', 'pre', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote',
                          'img', 'span', 'div', 'table', 'tr', 'td', 'th', 'thead', 'tbody',
                          'math', 'mrow', 'mi', 'mo', 'mtext', 'annotation', 'semantics', 'mspace'
                        ],
                        ALLOWED_ATTR: [
                          'href', 'target', 'rel', 'src', 'alt', 'class', 'title',
                          'xmlns', 'encoding', 'definitionURL'
                        ]
                      }) 
                    }}
                    className="prose dark:prose-invert max-w-none w-full
                      [&>*:first-child]:mt-0 [&>*:last-child]:mb-0
                      prose-headings:my-2 prose-headings:first:mt-0
                      prose-p:my-1 prose-p:leading-normal
                      prose-li:my-0.5 prose-img:rounded-lg
                      prose-img:my-2 prose-a:text-primary
                      prose-a:no-underline hover:prose-a:underline
                      prose-code:bg-muted prose-code:px-1 
                      prose-code:rounded prose-code:text-sm
                      prose-pre:bg-muted/50 prose-pre:p-4
                      [&>div]:my-1 [&>span]:my-1
                      [&_table]:my-2 [&_tr]:my-0.5
                      [&_p]:my-1 [&_ul]:my-1 [&_ol]:my-1
                      [&_li]:my-0.5 [&_pre]:my-2"
                  />
                ): isMarkdown(message.content) ? (
                  message.content
                    .split("```")
                    .map((part: string, index: number) => {
                      if (index % 2 === 0) {
                        return (
                          <Markdown
                            key={index}
                            rehypePlugins={[rehypeMathjax, rehypeRaw]}
                            remarkPlugins={[remarkGfm]}
                            className="prose-reset space-y-4"
                          >
                            {part}
                          </Markdown>
                        );
                      } else {
                        const [langLine, ...codeLines] = part.split("\n");
                        const lang = langLine.trim();
                        const code = codeLines.join("\n");

                        return (
                          <div className="code-block-reset">
                            <pre className="whitespace-pre-wrap py-4" key={index}>
                              <CodeDisplayBlock
                                code={code}
                                lang={lang || "plaintext"}
                              />
                            </pre>
                          </div>
                        );
                      }
                    })
                ) : (
                  // Plain text
                  <span className="whitespace-pre-wrap">{message.content}</span>
                )}

                {/* Attached files */}
                {message.files && message.files.length > 0 && (
                  <ScrollArea className="w-full whitespace-nowrap mt-2 pb-1">
                    <div className="flex w-max space-x-2 p-1">
                      {message.files.map((file, fileIndex) => {
                        const isImage = file.type.startsWith('image/');
                        const FileIcon = getFileIcon(file.type);
                        const styles = getFileStyles(file.type);

                        return (
                          <div key={fileIndex} className="shrink-0 relative">
                            <div className="relative w-14 h-14 rounded-lg bg-accent/40 overflow-hidden group">
                              {isImage ? (
                                <a
                                  href={file.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="block h-full"
                                >
                                  <img
                                    src={file.url}
                                    alt={file.name}
                                    className="h-full w-full object-cover rounded-lg"
                                  />
                                </a>
                              ) : (
                                <a
                                  href={file.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`h-full w-full flex flex-col items-center justify-center rounded-lg p-1.5 ${styles.bg} hover:bg-accent/60 transition-colors`}
                                >
                                  <FileIcon className={`w-5 h-5 ${styles.text}`} />
                                  <div className="flex flex-col items-center gap-1">
                                    <span className="text-[8px] font-medium truncate w-full text-center text-muted-foreground leading-none">
                                      {file.name.length > 12 ? file.name.substring(0, 12) + '...' : file.name}
                                    </span>
                                    <span className="text-[8px] text-muted-foreground leading-none">
                                      {formatFileSize(file.size)}
                                    </span>
                                  </div>
                                </a>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <ScrollBar orientation="horizontal" />
                  </ScrollArea>
                )}
              </ChatBubbleMessage>
              {message.role === 'assistant' && (
                <ActionButtons
                  index={index}
                  content={message.content}
                  reaction={messageReactions[index]}
                  copiedMessageId={copiedMessageId}
                  onReaction={handleReaction}
                  onCopy={handleCopyWithFeedback}
                />
              )}
            </ChatBubble>
          </motion.div>
        ))}

        {/* Loading state with simplified animation */}
        {isGenerating && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            style={{ willChange: 'opacity' }}
          >
            <ChatBubble variant="received">
              <ChatBubbleAvatar src="" fallback={siteConfig.avatars.assistant} />
              <ChatBubbleMessage isLoading />
            </ChatBubble>
          </motion.div>
        )}
      </ChatMessageList>
  ), [messages, isGenerating, messageReactions, copiedMessageId, handleCopyWithFeedback, handleReaction]);

  // Use useMemo for expensive computations
  const fileInputAcceptTypes = React.useMemo(() => [
    "image/jpeg",
    "image/png",
    "image/gif",
    ".pdf",
    ".doc",
    ".docx",
    ".txt",
    ".xls",
    ".xlsx",
    ".json",
    "audio/mpeg",
    "audio/wav",
    "audio/mp3",
    "audio/m4a",
  ].join(","), []);

  const handleNewChatClick = () => {
    createNewSession();
    setMessages([{
      role: 'assistant',
      content: config.initialMessage,
      files: undefined
    }]);
  }

  return (
    <ExpandableChat
      size={config.size}
      position={config.position}
      className="z-[9999]"
    >
      <ExpandableChatHeader className="bg-muted/60 flex-col text-center justify-center relative">
        <h1 className="text-lg font-semibold">{siteConfig.chat.title}</h1>
        <p className="text-sm">{siteConfig.chat.subtitle}</p>

        <div className="absolute max-sm:bottom-1 sm:top-2 left-2 group/refresh">
          <Button
            variant="outline"
            size="sm"
            className="px-2  gap-0 "
            onClick={handleNewChatClick}
          >
            <RefreshCcw className="size-4 group-hover/refresh:rotate-180 transition-transform duration-300" />
            <span className="w-0 overflow-hidden group-hover/refresh:w-auto group-hover/refresh:pl-1.5 transition-all duration-300">
              {siteConfig.chat.newChatButton}
            </span>
          </Button>
        </div>

        {config.features.toggleTheme && (
          <div className="absolute top-2 max-sm:left-2 sm:right-2">
            <ThemeToggle />
          </div>
        )}
      </ExpandableChatHeader>
      <ExpandableChatBody>
        {MemoizedMessageList}
      </ExpandableChatBody>
      <ExpandableChatFooter className="bg-muted/25 p-2">
        <form
          ref={formRef}
          onSubmit={onSubmit}
          className="relative rounded-lg border bg-background focus-within:ring-1 focus-within:ring-ring"
        >
          {selectedFiles.length > 0 && (
            <div className="px-3 pt-2">
              <ScrollArea className="w-full whitespace-nowrap">
                <div className="flex w-max space-x-2 p-1 -mt-1 pb-2">
                  {selectedFiles.map((fileState, index) => {
                    const { status } = fileState;

                    return (
                      <FilePreview
                        key={index}
                        file={fileState}
                        status={status}
                        onRemove={removeFile}
                        index={index}
                      />
                    );
                  })}
                </div>
                <ScrollBar orientation="horizontal" />
              </ScrollArea>
              <div className="h-px bg-border/50" />
            </div>
          )}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            className="hidden"
            multiple
            accept={fileInputAcceptTypes}
          />
          <ChatInput
            value={input}
            onKeyDown={onKeyDown}
            onChange={handleInputChange}
            placeholder={siteConfig.chat.placeholder}
            className="min-h-16 resize-none rounded-lg bg-background border-0 p-3 shadow-none focus-visible:ring-0"
          />
          <div className="flex items-center p-3 pt-0 pb-1">
            {config.features.attachFiles && (
              <Button
                variant="ghost"
                size="icon"
                type="button"
                onClick={handlePaperclipClick}
              >
                <Paperclip className="size-4" />
                <span className="sr-only">{siteConfig.fileAttachment.srOnlyLabel}</span>
              </Button>
            )}

            {config.features.voiceInput && (
              <Button
                variant={isRecording ? "destructive" : "ghost"}
                size="icon"
                type="button"
                onClick={handleVoiceInput}
                className="relative transition-all duration-200"
              >
                {isRecording ? (
                  <>
                    <MicOff className="size-3" />
                    <span className="absolute -inset-0.5 animate-pulse rounded-full bg-red-500/20" />
                  </>
                ) : (
                  <Mic className="size-4" />
                )}
                <span className="sr-only">
                  {isRecording ? siteConfig.actions.stopRecording : siteConfig.actions.startRecording}
                </span>
              </Button>
            )}

            {isRecording && (
              <div className="flex items-center gap-2 px-3 py-1.5 ml-2 text-xs font-medium bg-red-500/10 dark:bg-red-950/50 text-red-600 dark:text-red-400 rounded-full border border-red-200 dark:border-red-800">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-red-400 dark:bg-red-500 opacity-75 animate-ping" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500 dark:bg-red-400" />
                </span>
                {siteConfig.voiceRecording.listeningLabel}
              </div>
            )}

            <Button
              disabled={!input || isLoading}
              type="submit"
              size="sm"
              className="ml-auto gap-1.5"
            >
              {siteConfig.chat.sendButton}
              <CornerDownLeft className="size-3.5" />
            </Button>
          </div>
        </form>
      </ExpandableChatFooter>
    </ExpandableChat>
  );
}