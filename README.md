# Chatbot UI SDK

[![MIT License](https://img.shields.io/badge/License-MIT-green.svg)](https://choosealicense.com/licenses/mit/)
[![React](https://img.shields.io/badge/React-18.3-blue.svg)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue.svg)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC.svg)](https://tailwindcss.com/)

A modern, customizable chatbot widget that seamlessly integrates into any web application. Built with React 18, TypeScript, and Tailwind CSS, featuring Shadow DOM encapsulation for style isolation.

🌐 **Live Demo**: [chatbot.vishkx.com](https://chatbot.vishkx.com)

---

## 🎨 UI Preview

| **Light Mode** | **Dark Mode** |
|:--------------:|:-------------:|
| ![Light Mode](./public/home-light.png) | ![Dark Mode](./public/home-dark.png) |

---

## ✨ Features

### Core Features
- 🎨 **Theme Switching** - Light/Dark mode with smooth transitions
- 📝 **Markdown Support** - Full GFM (GitHub Flavored Markdown) support
- 🎨 **Syntax Highlighting** - Code blocks with multiple language support
- ⚡ **Real-time Chat** - Instant message streaming interface
- 🔊 **Voice Input** - Speech-to-text capabilities
- 📎 **File Attachments** - Upload and share files in chat
- 🎯 **Customizable Layout** - Flexible positioning and sizing options
- 🧮 **LaTeX Support** - Math equations via MathJax
- 💾 **Session Persistence** - Chat history across sessions
- 👍 **Message Reactions** - Like/dislike feedback system
- 📋 **One-click Copy** - Copy code and messages instantly
- 🔄 **Session Management** - Create new chat sessions

### Technical Features
- 🛡️ **Shadow DOM Encapsulation** - Style isolation from host page
- 📱 **Responsive Design** - Works on all screen sizes
- ♿ **Accessibility First** - ARIA labels and keyboard navigation
- 🏗️ **Type-Safe** - Full TypeScript support
- ✨ **Animations** - Smooth Framer Motion transitions
- 🚫 **XSS Protection** - Sanitized HTML rendering with DOMPurify
- 📦 **Modular Architecture** - Tree-shakeable components

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ or Bun
- npm, yarn, or bun package manager

### Installation

```bash
# Clone the repository
git clone https://github.com/vishal-katta/chatbot-ui-sdk.git
cd chatbot-ui-sdk

# Install dependencies
npm install
# or
bun install
```

### Development

```bash
# Start development server
npm run dev

# Build for production (includes SDK)
npm run build

# Build SDK only
npm run build:sdk

# Preview production build
npm run preview
```

---

## 📦 Integration

### Using the Hosted SDK

Add this snippet to your website's HTML:

```html
<script>
  window.ChatbotConfig = {
    position: 'bottom-right', // "bottom-right" | "bottom-left"
    size: "lg",               // "sm" | "md" | "lg" | "xl" | "full"
    initialMessage: 'Hello! How can I assist you today?',
    features: {
      toggleTheme: true,
      voiceInput: true,
      attachFiles: true
    },
    theme: {
      mode: "light" // "dark" | "light"
    },
    api: {
      url: "YOUR_API_ENDPOINT",
      token: "YOUR_API_TOKEN",
      sessionId: "UNIQUE_SESSION_ID" // Optional: Auto-generated if not provided
    }
  };
</script>
<script src="https://chatbot.vishkx.com/sdk/embed-chatbot.js" async></script>
```

### Self-Hosted SDK

After building (`npm run build`), serve the `dist/sdk/` directory and update the script src:

```html
<script src="https://your-domain.com/sdk/embed-chatbot.js" async></script>
```

---

## ⚙️ Configuration

### Full Configuration Options

```typescript
interface ChatbotConfig {
  // Appearance
  position: 'bottom-right' | 'bottom-left';
  size: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  initialMessage?: string;
  
  // Theme
  theme: {
    mode: 'light' | 'dark';
  };
  
  // Feature toggles
  features: {
    toggleTheme: boolean;   // Show theme switcher
    voiceInput: boolean;    // Enable voice input
    attachFiles: boolean;   // Enable file uploads
  };
  
  // API configuration
  api: {
    url: string;                      // Your chat API endpoint
    token: string;                    // Authentication token
    sessionId?: string;               // Session identifier (auto-generated if omitted)
    upload_url?: string;              // File upload endpoint (auto-configured)
    session_chat_history_url?: string; // History endpoint (auto-configured)
  };
}
```

### Size Reference

| Size | Desktop Width | Mobile |
|------|--------------|--------|
| `sm` | 320px | Full width |
| `md` | 400px | Full width |
| `lg` | 480px | Full width |
| `xl` | 560px | Full width |
| `full` | Full viewport | Full viewport |

---

## 🏗️ Project Structure

```
chatbot-ui-sdk/
├── public/
│   ├── embed-chatbot.js      # SDK loader script
│   ├── home-light.png        # Light mode preview
│   └── home-dark.png         # Dark mode preview
│
├── src/
│   ├── components/
│   │   ├── ui/               # Shadcn/ui components
│   │   │   ├── chat/         # Chat-specific components
│   │   │   ├── button.tsx
│   │   │   ├── dialog.tsx
│   │   │   └── ...
│   │   ├── json-editor/      # Config editor components
│   │   │   ├── json-editor.tsx
│   │   │   ├── usage-snippet.tsx
│   │   │   └── json-validator.ts
│   │   ├── chat-support.tsx  # Main chat component
│   │   ├── theme-toggle.tsx  # Theme switcher
│   │   └── code-display-block.tsx
│   │
│   ├── contexts/
│   │   └── ConfigContext.ts  # Global configuration context
│   │
│   ├── hooks/
│   │   ├── use-mobile.ts     # Mobile detection hook
│   │   └── useCustomChat.ts  # Chat state management
│   │
│   ├── lib/
│   │   └── utils.ts          # Utility functions
│   │
│   ├── types/
│   │   └── index.ts          # TypeScript definitions
│   │
│   ├── config.ts             # Site configuration
│   ├── index.js              # SDK entry point
│   └── main.tsx              # App entry point
│
├── dist/                     # Production build output
│   └── sdk/                  # SDK files for distribution
│       ├── chatbot.bundle.js
│       ├── chatbot.css
│       └── embed-chatbot.js
│
├── vite.config.ts            # Main Vite configuration
├── vite.sdk.config.ts        # SDK build configuration
├── vercel.json               # Vercel deployment config
├── tailwind.config.js        # Tailwind CSS configuration
└── package.json
```

---

## 🎯 Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Host Website                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│   ┌─────────────────────────────────────────────────────────┐   │
│   │                 embed-chatbot.js                         │   │
│   │  • Loads React & ReactDOM from CDN                       │   │
│   │  • Injects chatbot.bundle.js & chatbot.css               │   │
│   │  • Creates Shadow DOM container                          │   │
│   └─────────────────────────────────────────────────────────┘   │
│                              │                                   │
│                              ▼                                   │
│   ┌─────────────────────────────────────────────────────────┐   │
│   │                    Shadow DOM                            │   │
│   │  ┌─────────────────────────────────────────────────┐    │   │
│   │  │              React Application                    │    │   │
│   │  │                                                   │    │   │
│   │  │  ┌─────────────┐    ┌──────────────────────┐    │    │   │
│   │  │  │ ConfigContext│───▶│   ChatSupport        │    │    │   │
│   │  │  └─────────────┘    │   ├── ChatHeader      │    │    │   │
│   │  │                     │   ├── MessageList     │    │    │   │
│   │  │  ┌─────────────┐    │   ├── ChatInput       │    │    │   │
│   │  │  │ useCustomChat│───▶│   └── ThemeToggle    │    │    │   │
│   │  │  └─────────────┘    └──────────────────────┘    │    │   │
│   │  │                                                   │    │   │
│   │  └─────────────────────────────────────────────────┘    │   │
│   │                          │                               │   │
│   │            Isolated CSS (chatbot.css)                    │   │
│   └─────────────────────────────────────────────────────────┘   │
│                              │                                   │
└─────────────────────────────│───────────────────────────────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │   Your Chat API      │
                    │   (Backend Server)   │
                    └─────────────────────┘
```

---

## 📜 Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Build production bundle (app + SDK) |
| `npm run build:sdk` | Build SDK bundle only |
| `npm run copy:sdk` | Copy SDK files to dist folder |
| `npm run preview` | Preview production build locally |
| `npm run preview:sdk` | Preview SDK build |
| `npm run lint` | Run ESLint for code quality |

---

## 🚢 Deployment

### Vercel (Recommended)

1. **Push to Git**: Ensure your code is in a Git repository (GitHub, GitLab, Bitbucket)

2. **Import to Vercel**: 
   - Go to [vercel.com/new](https://vercel.com/new)
   - Import your repository
   - Vercel auto-detects Vite configuration

3. **Deploy**: Click "Deploy" - Vercel handles everything automatically

4. **SDK Access**: After deployment, your SDK is available at:
   ```
   https://your-project.vercel.app/sdk/embed-chatbot.js
   https://your-project.vercel.app/sdk/chatbot.bundle.js
   https://your-project.vercel.app/sdk/chatbot.css
   ```

### Manual Deployment

```bash
# Build the project
npm run build

# Deploy the 'dist' folder to any static hosting:
# - Netlify
# - AWS S3 + CloudFront
# - GitHub Pages
# - Firebase Hosting
# - Any static file server
```

---

## 🔧 Environment Variables

This project doesn't require environment variables for the frontend. All configuration is done through `window.ChatbotConfig` at runtime.

For your **backend API**, you'll need to configure:

| Variable | Description |
|----------|-------------|
| `CHAT_API_URL` | Your chat API endpoint URL |
| `CHAT_API_TOKEN` | Authentication token for API requests |

---

## 📚 Tech Stack

### Frontend
| Technology | Version | Purpose |
|------------|---------|---------|
| React | 18.3+ | UI framework |
| TypeScript | 5.6+ | Type safety |
| Vite | 5.4+ | Build tool & dev server |
| Tailwind CSS | 3.4+ | Styling |
| Framer Motion | 11+ | Animations |
| Shadcn/ui | - | UI components |

### Integrations
| Package | Purpose |
|---------|---------|
| react-markdown | Markdown rendering |
| rehype-mathjax | Math equations |
| react-code-blocks | Code syntax highlighting |
| DOMPurify | XSS protection |
| Lucide React | Icons |
| Sonner | Toast notifications |

---

## 🧪 Browser Support

| Browser | Support |
|---------|---------|
| Chrome | ✅ 88+ |
| Firefox | ✅ 78+ |
| Safari | ✅ 14+ |
| Edge | ✅ 88+ |

**Requirements:**
- Shadow DOM v1 support
- Speech Recognition API (for voice input)
- ES2015+ JavaScript

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. **Fork** the repository
2. **Create** your feature branch
   ```bash
   git checkout -b feature/amazing-feature
   ```
3. **Commit** your changes
   ```bash
   git commit -m 'Add some amazing feature'
   ```
4. **Push** to the branch
   ```bash
   git push origin feature/amazing-feature
   ```
5. **Open** a Pull Request

### Development Guidelines
- Follow the existing code style
- Add TypeScript types for new code
- Test on both light and dark themes
- Ensure mobile responsiveness
- Update documentation as needed

---

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- [Shadcn/ui](https://ui.shadcn.com/) for the beautiful component library
- [Radix UI](https://www.radix-ui.com/) for accessible primitives
- [Tailwind CSS](https://tailwindcss.com/) for the utility-first CSS framework
- [Vite](https://vitejs.dev/) for the blazing fast build tool

---

<p align="center">
  Made with ❤️ by <a href="https://github.com/vishal-katta">Vishal Katta</a>
</p>