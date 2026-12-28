import type { Core, Host } from "../contract";
import { start as startCore } from "../core";
import { addStyles } from "../styles";
import { oldApi } from "./api";
import css from "./old.css?inline";

export function start(host: Host): Core {
  const core = startCore(host, oldApi(host.old!));
  addStyles(host.root, css);
  return core;
}
