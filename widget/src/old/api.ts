import { ChatError, failure, GENERIC, reach } from "../api";
import { newId, type Message, type Old } from "../chat";
import type { OldConfig } from "../contract";
import type { FileRef } from "../types";

const FILE_TYPES =
  "image/jpeg,image/png,image/gif,.pdf,.doc,.docx,.txt,.xls,.xlsx,.json,audio/mpeg,audio/wav,audio/mp3,audio/m4a";

/** The old widget sent this along to the site's own server, and some servers refuse requests without it */
function siteCheck(url: string): Record<string, string> {
  const value = /(?:^|;\s*)XSRF-TOKEN=([^;]*)/.exec(document.cookie)?.[1];
  const ours = new URL(url, location.href).origin === location.origin;
  return value && ours ? { "X-XSRF-TOKEN": decodeURIComponent(value) } : {};
}

/** Talks to a site's API exactly as the old widget did. Sites depend on every name in here. */
export function oldApi({ url, token, sessionId, toggleTheme }: OldConfig): Old {
  return {
    sessionId,
    toggleTheme,
    fileTypes: FILE_TYPES,
    newId: () => newId().slice(0, 8),

    async *reply({ content, files }, session, signal) {
      const response = await reach(
        () =>
          fetch(url, {
            method: "POST",
            headers: {
              Token: token,
              "Content-Type": "application/json",
              Accept: "application/json, text/plain, */*",
              ...siteCheck(url),
            },
            body: JSON.stringify({
              data: { session_id: session, message: content, extra_details: { files: files ?? [] } },
            }),
            signal,
          }),
        signal,
      );
      if (!response.ok) throw new ChatError(failure(response));
      const { meta, data } = (await response.json()) ?? {};
      const messages = [data?.messages ?? []].flat();
      if (!meta?.status || !messages.length) {
        const shown = data?.error || (!meta?.status && meta?.message);
        if (shown || !meta?.status) throw new ChatError(typeof shown === "string" ? shown : GENERIC);
      }
      for (const message of messages) yield String(message ?? "");
    },

    async history(session, signal): Promise<Message[]> {
      const response = await fetch(`${url}/${session}/chat_history`, {
        headers: { Token: token, Accept: "application/json", ...siteCheck(url) },
        signal,
      });
      if (!response.ok) throw new Error(`History answered ${response.status}`);
      const { meta, data } = await response.json();
      if (!meta?.status || !Array.isArray(data)) throw new Error("History isn't available");
      // Newest first
      return data.reverse().flatMap((item) =>
        [item.message].flat().map((text) => ({
          id: newId(),
          role: item.type === "ai" ? ("assistant" as const) : ("user" as const),
          text: String(text ?? ""),
        })),
      );
    },

    async upload(file, session): Promise<FileRef> {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch(`${url}/${session}/file_upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body,
      });
      const { meta, data } = await response.json();
      if (!meta?.status || !data?.url) throw new Error(meta?.message ?? "Upload failed");
      // The address goes back to the API as it came. It is checked before it is shown.
      return { url: data.url, type: file.type, name: file.name, size: file.size };
    },
  };
}
