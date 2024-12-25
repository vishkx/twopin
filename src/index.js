import './index.css'
import ChatbotWidget from './App';

const init = (config) => {
    const container = config.shadowRoot.getElementById(config.containerId);
    if (!container) {
        console.error('Container not found:', config.containerId);
        return;
    }

    ReactDOM.createRoot(container).render(
        React.createElement(ChatbotWidget, config)
    );
};

export default {
    init
}; 