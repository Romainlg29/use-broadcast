import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const packageJson = JSON.parse(readFileSync("package.json", "utf8"));
const archive = resolve(".pack-check", `${packageJson.name}-${packageJson.version}.tgz`);

// `attw` is resolved from node_modules/.bin, which the package manager puts on PATH.
const result = spawnSync(`attw --pack "${archive}" --profile esm-only`, {
  stdio: "inherit",
  shell: true,
});

if (result.error) throw result.error;
if (result.status !== 0) {
  throw new Error(`attw failed on ${archive} with exit code ${result.status ?? "unknown"}`);
}
