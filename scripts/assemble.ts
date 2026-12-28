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
const mit = `Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;
const phosphor = `The icons come from Phosphor (https://phosphoricons.com).\n\nMIT License\n\nCopyright (c) 2023 Phosphor Icons\n\n${mit}`;
// Only in sdk/chatbot.css, the old widget's own styles
const tailwind = `Tailwind CSS, @tailwindcss/typography and tailwindcss-animate\n\nMIT License\n\nCopyright (c) Tailwind Labs, Inc.\nCopyright (c) 2020 Jamie Kyle\n\n${mit}`;
const texts = Object.entries(used).map(
  ([name, file]) => `${name}\n\n${readFileSync(resolve(root, file), "utf8").trim()}`,
);
const own = `Twopin\n\n${readFileSync(resolve(root, "LICENSE"), "utf8").trim()}\n\nIt includes the work below. Thank you to everyone who made it.`;
writeFileSync(resolve(out, "licences.txt"), [own, ...texts, phosphor, tailwind].join("\n\n----\n\n") + "\n");
