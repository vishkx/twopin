/**
 * Site Configuration
 * Centralized configuration for all site-related data
 */

export const siteConfig = {
  // Basic site information
  name: "Chatbot SDK",
  title: "Chatbot",
  description: "A customizable chatbot UI SDK",
  
  // Chat header configuration
  chat: {
    title: "Chat with our AI ✨",
    subtitle: "Ask any question for our AI to answer",
    placeholder: "Type your message here...",
    sendButton: "Send Message",
    newChatButton: "New Chat",
  },

  // User avatars/fallbacks
  avatars: {
    user: "👨🏽",
    assistant: "🤖",
  },

  // Voice recording
  voiceRecording: {
    listeningLabel: "Listening",
  },

  // File attachment
  fileAttachment: {
    srOnlyLabel: "Attach file",
  },

  // Action buttons
  actions: {
    like: "Like",
    dislike: "Dislike",
    copy: "Copy message",
    stopRecording: "Stop Recording",
    startRecording: "Start Recording",
  },

  // Error messages
  errors: {
    speechNotSupported: "Speech recognition is not supported in this browser.",
    genericError: "Something went wrong",
    sendError: "An error occurred while sending the message",
  },
} as const;

export type SiteConfig = typeof siteConfig;
