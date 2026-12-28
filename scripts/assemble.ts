import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

/** Puts the site and the widget together in dist/, as they are hosted */
const root = resolve(import.meta.dir, "..");
const out = resolve(root, "dist");
rmSync(out, { recursive: true, force: true });
cpSync(resolve(root, "site/dist"), out, { recursive: true });
cpSync(resolve(root, "widget/dist"), out, { recursive: true });

// What we ship includes these, and their licences ask to be passed on
const used = {
  Preact: "widget/node_modules/preact/LICENSE",
  marked: "widget/node_modules/marked/LICENSE",
  Geist: "site/node_modules/@fontsource-variable/geist/LICENSE",
  "Geist Mono": "site/node_modules/@fontsource-variable/geist-mono/LICENSE",
  "Big Shoulders": "site/node_modules/@fontsource/big-shoulders-display/LICENSE",
  "Bowlby One": "site/node_modules/@fontsource/bowlby-one/LICENSE",
  Italiana: "site/node_modules/@fontsource/italiana/LICENSE",
  "Young Serif": "site/node_modules/@fontsource/young-serif/LICENSE",
};
const lucide = `Some icons come from Lucide (https://lucide.dev), ISC licence.
Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors.
Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.`;
const texts = Object.entries(used).map(
  ([name, file]) => `${name}\n\n${readFileSync(resolve(root, file), "utf8").trim()}`,
);
const own = `Twopin\n\n${readFileSync(resolve(root, "LICENSE"), "utf8").trim()}\n\nIt includes the work below. Thank you to everyone who made it.`;
writeFileSync(resolve(out, "licences.txt"), [own, ...texts, lucide].join("\n\n----\n\n") + "\n");
