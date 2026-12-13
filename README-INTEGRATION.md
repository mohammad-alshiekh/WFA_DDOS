# Integration notes

This package is a complete refreshed project layout based on the public repository's documented services and source tree. The WAF and target implementations have been reorganised and hardened for a local demonstration. The dashboard keeps the original Next.js/React/Recharts technology direction but replaces random resource metrics and renames the non-protocol Slowloris option to `slow endpoint load`.

Before merging with a separate working copy, preserve any local changes you have not committed. Compare `.env`, Docker Compose overrides, and any deployment-specific configuration. Do not copy production secrets into this package.
