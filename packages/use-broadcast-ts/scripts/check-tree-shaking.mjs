import { rolldown } from "rolldown";

const peers = ["react", "zustand/vanilla", "vue", "@angular/core", "svelte/store"];
const entries = {
  index: null,
  core: null,
  react: "react",
  zustand: "zustand/vanilla",
  vue: "vue",
  angular: "@angular/core",
  svelte: "svelte/store",
};

for (const [entry, allowedPeer] of Object.entries(entries)) {
  const build = await rolldown({
    input: `dist/${entry}.js`,
    external: peers,
    treeshake: true,
  });
  const { output } = await build.generate({ format: "es" });
  await build.close();

  const code = output
    .filter((item) => item.type === "chunk")
    .map((item) => item.code)
    .join("\n");

  for (const peer of peers) {
    if (peer !== allowedPeer && code.includes(peer)) {
      throw new Error(`${entry} unexpectedly includes the ${peer} adapter dependency`);
    }
  }
}

process.stdout.write("Each adapter bundle excludes unrelated framework peers.\n");
