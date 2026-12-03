import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";

const packageJson = JSON.parse(readFileSync("package.json", "utf8"));
const archive = resolve(".pack-check", `${packageJson.name}-${packageJson.version}.tgz`);
const packedSize = statSync(archive).size;
const tar = gunzipSync(readFileSync(archive));
const files = new Map();

for (let offset = 0; offset + 512 <= tar.length;) {
  const header = tar.subarray(offset, offset + 512);
  if (header.every((byte) => byte === 0)) break;

  const text = (start, end) => header.subarray(start, end).toString("utf8").replace(/\0.*$/u, "");
  const name = text(0, 100);
  const prefix = text(345, 500);
  const path = prefix ? `${prefix}/${name}` : name;
  const size = Number.parseInt(text(124, 136).trim() || "0", 8);
  const type = text(156, 157);

  if (type === "" || type === "0") files.set(path, size);
  offset += 512 + Math.ceil(size / 512) * 512;
}

const entries = ["index", "core", "react", "zustand", "vue", "angular", "svelte"];
const expected = new Set([
  "package/LICENSE",
  "package/README.md",
  "package/package.json",
  ...entries.flatMap((entry) => [
    `package/dist/${entry}.js`,
    `package/dist/${entry}.d.ts`,
    `package/dist/${entry}.d.ts.map`,
    ...(entry === "index" ? [] : [`package/dist/${entry}.js.map`]),
  ]),
]);

const unexpected = [...files.keys()].filter((path) => !expected.has(path));
const missing = [...expected].filter((path) => !files.has(path));
if (unexpected.length || missing.length) {
  throw new Error(
    [
      unexpected.length ? `Unexpected package files: ${unexpected.join(", ")}` : "",
      missing.length ? `Missing package files: ${missing.join(", ")}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
  );
}

const unpackedSize = [...files.values()].reduce((total, size) => total + size, 0);
if (packedSize > 20 * 1024 || unpackedSize > 64 * 1024) {
  throw new Error(
    `Package exceeds its size budget: ${packedSize} packed bytes, ${unpackedSize} unpacked bytes`,
  );
}

process.stdout.write(
  `Package contents verified: ${files.size} files, ${packedSize} packed bytes, ${unpackedSize} unpacked bytes.\n`,
);
