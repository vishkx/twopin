import { useState, KeyboardEvent, useEffect } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { validateJson, formatJson } from "./json-validator";
import { FileJson, AlertTriangle, Save } from "lucide-react";
import { useConfig } from "@/contexts/ConfigContext";
import { toast, Toaster } from "sonner";
import { UsageSnippet } from "./usage-snippet";

export function JsonEditor() {
  const { config, setConfig } = useConfig();
  const { containerId, shadowRoot, ...generalConfig } = config;
  const [value, setValue] = useState("");
  const [error, setError] = useState<string>();

  useEffect(() => {
    setValue(JSON.stringify(generalConfig, null, 3));
  }, [config]);

  const onSave = (value: any) => {
    console.log("Saving JSON:", value);
    try {
      setConfig({
        ...value,
        api: {
          ...value.api,
          upload_url: `${value.api.url}/${value.api.sessionId}/file_upload`,
          session_chat_history_url: `${value.api.url}/${value.api.sessionId}/chat_history`
        }
      });
      toast.success("Config saved successfully");
    } catch (error) {
      toast.error("Error saving Config");
    }
  };

  const onChange = (value: string) => {
    // console.log("JSON changed:", value);
  };

  const handleChange = (newValue: string) => {
    setValue(newValue);
    const validation = validateJson(newValue);
    setError(validation.error);
    if (validation.isValid && onChange) {
      onChange(newValue);
    }
  };

  const handleFormat = () => {
    const formatted = formatJson(value);
    setValue(formatted);
    handleChange(formatted);
  };

  const handleSave = () => {
    if (!error && onSave) {
      onSave({ containerId, shadowRoot, ...JSON.parse(value) });
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.target as HTMLTextAreaElement;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      
      const newValue = value.substring(0, start) + '  ' + value.substring(end);
      setValue(newValue);
      
      // Set cursor position after the inserted tabs
      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      }, 0);
    }
  };

  return (
    <div className="space-y-4 p-6 h-screen w-full overflow-y-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <FileJson className="h-5 w-5" />
          <h3 className="font-medium">Config Editor</h3>
        </div>
        <div className="flex space-x-2">
          <Button
            variant="outline"
            onClick={handleFormat}
          >
            Format
          </Button>
          <Button
            variant="default"
            onClick={handleSave}
            disabled={!!error}
          >
            <Save className="h-4 w-4" />
            Save
          </Button>
        </div>
      </div>

      <div>
        <Textarea
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={20}
          className="font-mono resize-y"
          placeholder="Enter JSON here..."
          spellCheck={false}
        />
        
        {error && (
          <Alert variant="destructive" className="mt-2">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </div>

      {/* Usage Code Snippet Section */}
      <UsageSnippet configJson={value} />

      <Toaster
        position="bottom-left"
        expand={false}
        richColors
        theme={generalConfig?.theme?.mode || "dark"}
      />
    </div>
  );
}