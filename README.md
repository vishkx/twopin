# Chatbot UI SDK

A modern, customizable chatbot widget that seamlessly integrates into any web application. Built with React 18, TypeScript, and Tailwind CSS, featuring Shadow DOM encapsulation for style isolation.

## 🎨 UI Preview

| **Light Mode** | **Dark Mode** |
|:--------------:|:-------------:|
| ![Light Mode](/public/home-light.png) | ![Dark Mode](/public/home-dark.png) |

## ✨ Features

### Core Features
- 🎨 Theme switching (Light/Dark mode)
- 📝 Markdown message formatting with GFM support
- 🎨 Code syntax highlighting with multiple language support
- ⚡ Real-time chat interface
- 🔊 Voice input capabilities
- 📎 File attachment support
- 🎯 Customizable positioning and sizing
- 🧮 LaTeX math equations support via MathJax
- 💾 Session-based chat history
- 👍 Message reactions (like/dislike)
- 📋 One-click code copying
- 🔄 New chat session creation

### Technical Features
- 🛡️ Shadow DOM encapsulation for style isolation
- 📱 Responsive design system
- ♿ Accessibility-first components
- 🏗️ Type-safe development with TypeScript
- 🎨 Tailwind CSS for styling
- 🔄 Custom React hooks for chat state management
- 🌐 Configurable API integration
- ✨ Framer Motion animations
- 🚫 Comprehensive error handling
- 🔒 Sanitized HTML rendering
- 📦 Modular component architecture

## 🚀 Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Development

```bash
# Start development server
npm run dev

# Build SDK
npm run build:sdk

# Preview SDK
npm run preview:sdk
```

### 3. Integration

Add to your HTML:

```html
<script>
window.ChatbotConfig = {
  theme: {
    mode: "light" // or "dark"
  },
  position: "bottom-right", // or "bottom-left"
  size: "xl", // "sm" | "md" | "lg" | "xl" | "full"
  initialMessage: "Hello! How can I assist you today?",
  features: {
    toggleTheme: true,
    voiceInput: true,
    attachFiles: true
  },
  api: {
    url: "YOUR_API_ENDPOINT",
    token: "YOUR_API_TOKEN",
    sessionId: "UNIQUE_SESSION_ID" // Optional: Auto-generated if not provided
  }
};
</script>
<script src="http://localhost:4046/sdk/embed-chatbot.js" async></script>
```

## ⚙️ Configuration

```typescript
interface ChatbotConfig {
  theme: {
    mode: 'light' | 'dark';
  };
  position: 'bottom-right' | 'bottom-left';
  size: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  initialMessage?: string;
  features: {
    toggleTheme: boolean;
    voiceInput: boolean;
    attachFiles: boolean;
  };
  api: {
    url: string;
    token: string;
    sessionId?: string;
    upload_url?: string;
    session_chat_history_url?: string;
  };
}
```

## 🏗️ Project Structure

```
chatbot-sdk/
├── src/
│   ├── components/
│   │   ├── ui/              # Shadcn UI components
│   │   │   ├── chat/       # Chat-specific components
│   │   │   ├── button.tsx
│   │   │   └── ...
│   │   ├── chat-support.tsx # Main chat component
│   │   ├── code-display-block.tsx
│   │   └── theme-toggle.tsx
│   ├── contexts/
│   │   └── ConfigContext.ts # Global configuration
│   ├── hooks/
│   │   ├── use-mobile.ts
│   │   └── useCustomChat.ts
│   ├── lib/
│   │   └── utils.ts        # Utility functions
│   └── index.ts           # SDK entry point
├── public/
│   └── embed-chatbot.js   # SDK loader script
└── vite.sdk.config.ts     # SDK build config
```

## 🔧 Technical Details

### Build System
- Vite with custom SDK configuration
- UMD bundle format for universal usage
- Automatic chunk splitting
- Tree-shaking enabled
- CSS variable-based theming
- Source maps in development

### Performance Features
- Memoized component renders
- Virtual message list
- Optimized file uploads
- Lazy-loaded syntax highlighting
- Debounced voice input
- Image optimization

### Browser Support
- Modern browsers (Chrome, Firefox, Safari, Edge)
- Speech Recognition API support required for voice input
- Shadow DOM v1 support required

## 🧪 Development

1. Clone the repository
```bash
git clone https://github.com/vishal-katta/chatbot-ui-sdk.git
cd chatbot-sdk
```

2. Install dependencies
```bash
npm install
```

3. Start development server
```bash
npm run dev
```

4. Build and preview SDK
```bash
npm run build:sdk
npm run preview:sdk
```

## 📚 Core Dependencies

- React 18.2+
- TypeScript 5.0+
- Tailwind CSS 3.0+
- Framer Motion
- Shadcn UI
- DOMPurify
- React Markdown
- Code Blocks
- MathJax
- UUID

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.