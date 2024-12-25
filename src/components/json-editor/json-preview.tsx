import { cn } from "@/lib/utils";

interface JsonPreviewProps {
  value: string;
  className?: string;
}

export function JsonPreview({ value, className }: JsonPreviewProps) {
  let formattedValue = value;
  try {
    formattedValue = JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    // Keep original value if parsing fails
  }

  return (
    <pre
      className={cn(
        "rounded-md bg-muted p-4 font-mono text-sm overflow-auto",
        className
      )}
    >
      <code>{formattedValue}</code>
    </pre>
  );
}