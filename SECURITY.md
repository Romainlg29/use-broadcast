# Security policy

Dependency installation is pinned to pnpm 11 with strict peers, a 24-hour release age, no-downgrade trust policy, exotic subdependency blocking, and only `esbuild` build scripts allowed. GitHub Actions use read-only defaults, least-privilege job permissions, SHA-pinned actions, cancellation, and timeouts. Releases use npm trusted publishing with OIDC provenance and a protected environment.

The pnpm trust policy contains version-specific exceptions for `semver@6.3.1` and `undici-types@6.21.0`. These are established transitive versions whose npm metadata cannot satisfy pnpm's current trust checks; upgrades must remove an exception as soon as the dependency graph no longer needs it. `tinyexec` is overridden to the available `1.3.0` release because a prior lockfile referenced the removed `1.3.1` release.

Please report vulnerabilities privately through the repository’s security advisory workflow.
