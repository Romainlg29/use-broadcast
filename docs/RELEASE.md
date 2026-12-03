# Release and supply-chain controls

The `release.yml` workflow runs only on `v*` tags, validates the tag against `packages/use-broadcast-ts/package.json`, builds and tests with a frozen pnpm install, checks the packed tarball, creates a GitHub build-provenance attestation for that exact tarball, and publishes it through npm trusted publishing (`id-token: write`) with npm provenance. Prerelease versions publish with the `beta` dist-tag.

Package validation uses an explicit file allowlist and size budget. Publishing fails if tests, sources, fixtures, configuration, workspace applications, or any other unintended file enters the tarball. The allowed payload is limited to the seven ESM entries, declarations and maps, `package.json`, `README.md`, and `LICENSE`.

Maintainers must configure the npm trusted publisher and protected `npm-release` environment, require the read-only PR checks before merging, keep the repository's default workflow token read-only, and require full-SHA pinning for Actions. The publishing environment should require reviewer approval and permit only release tags.
