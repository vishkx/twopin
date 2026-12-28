/** The address if it is safe to put in a link, otherwise undefined */
export function safeUrl(href: string): string | undefined {
  try {
    const url = new URL(href, globalThis.location?.href);
    return /^(https?|mailto):$/.test(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}
