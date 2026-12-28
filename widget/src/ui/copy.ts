import { useEffect, useState } from "preact/hooks";

/** [just copied, copy it] */
export function useCopy(text: string, from: () => Element | null): [boolean, () => void] {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  return [copied, () => void copy(text, from()).then(setCopied)];
}

async function copy(text: string, near: Element | null): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Pages without https have no clipboard access. This older way still works there.
    const box = document.createElement("textarea");
    box.value = text;
    box.style.cssText = "position:fixed;opacity:0";
    const active = (near?.getRootNode() as ShadowRoot | undefined)?.activeElement as HTMLElement;
    (near ?? document.body).append(box);
    box.select();
    const worked = document.execCommand("copy");
    box.remove();
    active?.focus();
    return worked;
  }
}
