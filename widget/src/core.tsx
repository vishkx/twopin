import { render } from "preact";
import { Chat, type Old } from "./chat";
import type { Core, Host } from "./contract";
import { addStyles } from "./styles";
import { App, type Opened } from "./ui/app";
import css from "./ui/panel.css?inline";

export function start(host: Host, old?: Old): Core {
  let settings = host.settings;
  let opened: Opened = { open: false, focus: 0 };
  const chat = new Chat(() => settings, host.emit, old);

  addStyles(host.root, css);
  const place = document.createElement("div");
  // Before the launcher, so Tab goes through the chat first
  host.container.prepend(place);
  // Typing here must not trigger the page's own keyboard shortcuts
  const keep = (event: Event) => event.stopPropagation();
  const keys = ["keydown", "keyup", "keypress"];
  keys.forEach((name) => place.addEventListener(name, keep));

  const leave = () => chat.leave();
  window.addEventListener("pagehide", leave);
  const otherTab = (event: StorageEvent) => chat.adopt(event.key);
  window.addEventListener("storage", otherTab);

  const draw = () =>
    render(<App host={host} chat={chat} settings={settings} opened={opened} />, place);
  draw();

  return {
    setOpen(open, focus) {
      opened = { open, focus: opened.focus + (open && focus ? 1 : 0) };
      draw();
    },
    send: (text) => chat.send(text),
    update(next) {
      settings = next;
      chat.refresh();
      draw();
    },
    destroy() {
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("storage", otherTab);
      chat.cancel();
      render(null, place);
      place.remove();
    },
  };
}
