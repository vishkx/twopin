import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Code, Copy, Check } from "lucide-react";
import { toast } from "sonner";

interface UsageSnippetProps {
  configJson: string;
}

export function UsageSnippet({ configJson }: UsageSnippetProps) {
  const [copied, setCopied] = useState(false);

  // Generate the usage code snippet based on current config
  const generateUsageSnippet = () => {
    try {
      const parsedConfig = JSON.parse(configJson);
      return `<script>
  window.ChatbotConfig = ${JSON.stringify(parsedConfig, null, 4).split('\n').map((line, i) => i === 0 ? line : '  ' + line).join('\n')};
</script>
<script src="https://chatbot.vishkx.com/sdk/embed-chatbot.js" async></script>`;
    } catch {
      return `<script>
  window.ChatbotConfig = {
    // Your config here
  };
</script>
<script src="https://chatbot.vishkx.com/sdk/embed-chatbot.js" async></script>`;
    }
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(generateUsageSnippet());
      setCopied(true);
      toast.success("Code copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy code");
    }
  };

  return (
    <div className="space-y-3 pt-4 border-t border-border">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Code className="h-5 w-5" />
          <h3 className="font-medium">Usage Code Snippet</h3>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleCopySnippet}
          className="flex items-center gap-2"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-green-500" />
              Copied!
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              Copy
            </>
          )}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Add this code to your website's HTML to embed the chatbot widget.
      </p>
      <pre className="bg-muted/50 border border-border rounded-lg p-4 overflow-x-auto">
        <code className="text-sm font-mono whitespace-pre text-foreground">
          {generateUsageSnippet()}
        </code>
      </pre>
    </div>
  );
}
