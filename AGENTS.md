# Repository guidance

This is a pnpm 11 workspace. Run `pnpm install --frozen-lockfile`, then `pnpm check`. The published package is `packages/use-broadcast-ts`; keep framework dependencies external and import adapters through explicit subpaths. Do not add JSON codecs or compatibility exports to the root entry.
