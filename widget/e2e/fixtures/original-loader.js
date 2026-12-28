(function() {
    // Load required dependencies first
    function loadScript(src, callback) {
        const script = document.createElement('script');
        script.type = 'text/javascript';
        script.src = src;
        script.onload = callback;
        document.head.appendChild(script);
    }

    // Add this helper function at the top
    function getScriptBasePath() {
        const scripts = document.getElementsByTagName('script');
        for (const script of scripts) {
            if (script.src.includes('embed-chatbot.js')) {
                return script.src.substring(0, script.src.lastIndexOf('/') + 1);
            }
        }
        return '/';
    }

    // Initialize the chatbot
    function initChatbot() {
        const basePath = getScriptBasePath();
        const chatbotContainer = document.createElement('div');
        chatbotContainer.id = 'chatbot-container';
        
        const shadowRoot = chatbotContainer.attachShadow({ mode: 'open' });
        
        const shadowContainer = document.createElement('div');
        shadowContainer.id = 'chatbot-shadow-container';
        if (window.ChatbotConfig?.theme?.mode === 'dark') {
            shadowContainer.classList.add('dark');
        }
        shadowRoot.appendChild(shadowContainer);
        
        // Load styles first and wait for them to be applied before rendering the chatbot
        return fetch(`${basePath}chatbot.css`)
            .then(response => response.text())
            .then(css => {
                const styles = document.createElement('style');
                styles.textContent = css;
                shadowRoot.appendChild(styles);
                
                // Only after styles are loaded, append container and initialize React
                document.body.appendChild(chatbotContainer);

                const reactContainer = document.createElement('div');
                reactContainer.id = 'react-root';
                shadowContainer.appendChild(reactContainer);

                // Initialize React app after styles are ready
                window.ChatbotWidget.init({
                    containerId: 'react-root',
                    shadowRoot: shadowRoot,
                    ...window.ChatbotConfig
                });
            });
    }

    // Load dependencies and initialize
    function initialize() {
        const basePath = getScriptBasePath();
        loadScript('https://unpkg.com/react@18/umd/react.production.min.js', function() {
            loadScript('https://unpkg.com/react-dom@18/umd/react-dom.production.min.js', function() {
                loadScript(`${basePath}chatbot.bundle.js`, function() {
                    initChatbot().catch(console.error);
                });
            });
        });
    }

    // Start loading when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize);
    } else {
        initialize();
    }
})(); 