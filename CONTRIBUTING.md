# Contributing

Bug reports and small fixes are welcome. For anything bigger, please open an issue first so we can agree on it.

You need [Bun](https://bun.sh) 1.5 or later.

```bash
bun install
bun run start      # builds everything and serves the demo site
```

Before you open a pull request:

```bash
bun run lint
bun run typecheck
bun run test
bun run build
bun run --cwd widget size
cd widget && bunx playwright install && bunx playwright test
```

By sending a pull request you agree that your work is shared under the [MIT licence](LICENSE).

## Where things are

| Folder | What it is |
|---|---|
| `widget/src/loader.ts`, `widget.ts` | `v1.js`: the button and the page's controls |
| `widget/src/core.tsx`, `ui/` | The chat, loaded when a visitor reaches for it |
| `widget/src/markdown.ts` | Turns replies into elements |
| `widget/src/old/` | Keeps sites with the older script working |
| `site/` | The demo site |

## Rules that keep sites working

- Never insert a reply as an HTML string. Build elements.
- Only add to `widget/src/contract.ts`. A browser can run a slightly older `v1.js` with a newer core.
- Don't change the requests in `widget/src/old/api.ts`. Backends we can't see depend on them.
- Stay within the size limits in `widget/scripts/size.ts`.
