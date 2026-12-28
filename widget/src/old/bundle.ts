import { init } from "./init";

// The old loader calls this as soon as the file has loaded
(window as { ChatbotWidget?: unknown }).ChatbotWidget = { init };
