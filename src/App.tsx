import { ConfigProvider } from "./contexts/ConfigContext";

import ChatSupport from "./components/chat-support";
import { ThemeProvider } from "./components/theme-provider";
import { JsonEditor } from "./components/json-editor/json-editor";

import { ConfigType } from "./types/config";

function App(config: ConfigType) {
  const { isHome = false, ...mainConfig } = config;

  const queryParams = new URLSearchParams(window.location.search);
  const url = mainConfig?.api?.url || queryParams.get('url') || ':url';
  const token = mainConfig?.api?.token || queryParams.get('token') || ':token';

  return (
    <ConfigProvider
      config={{
        ...mainConfig,
        api: {
          ...mainConfig.api,
          url,
          token,
        },
      }}
    >
      <ThemeProvider>
        {isHome ? <JsonEditor /> : null}
        <ChatSupport />
      </ThemeProvider>
    </ConfigProvider>
  );
}

export default App;
