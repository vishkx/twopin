import * as React from "react";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";

const ChatMessageList = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { messagesLength: number }
>(
  ({ className, children, messagesLength, ...props }, ref) => {
    const messagesEndRef = React.useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    React.useEffect(() => {
      scrollToBottom();
    }, [messagesLength]);

    return (
      <ScrollArea
        className={cn("h-full w-full", className)}
        {...(props as React.ComponentPropsWithoutRef<typeof ScrollArea>)}
      >
        <div className="flex flex-col p-4 px-3 gap-8">
          {children}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>
    );
  }
);

ChatMessageList.displayName = "ChatMessageList";

export { ChatMessageList };
