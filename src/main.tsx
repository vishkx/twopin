import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

import './index.css';

// Get the root div from index.html
const rootElement = document.getElementById('root');

if (rootElement) {
  // Create shadow DOM on the root element
  const shadowRoot = rootElement.attachShadow({ mode: 'open' });

  // Create container for the chatbot inside shadow DOM
  const shadowContainer = document.createElement('div');
  shadowContainer.id = 'chatbot-shadow-container';
  
  // Inject styles into shadow DOM
  const styleSheet = document.createElement('style');
  // Import all styles from Vite's generated CSS
  styleSheet.textContent = Array.from(document.styleSheets)
    .map(sheet => {
      try {
        return Array.from(sheet.cssRules)
          .map(rule => rule.cssText)
          .join('\n');
      } catch (e) {
        console.warn('Could not load styles from sheet', e);
        return '';
      }
    })
    .join('\n');
  
  // Add style element first
  shadowRoot.appendChild(styleSheet);
  // Then add the container
  shadowRoot.appendChild(shadowContainer);

  // Create React root and render
  const root = ReactDOM.createRoot(shadowContainer);
  root.render(
    <App
      shadowRoot={shadowRoot}
      isHome
      // api={{
      //   sessionId: "6177b3cb"
      // }}
    />
  );
}
