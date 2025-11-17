# @blackcat/auth – Roadmap

## Stage 1 – Foundations (in progress)
- `AuthClient` (password grant, refresh, client credentials, `/userinfo`).
- Device-code helpers (`startDeviceCode`, `pollDeviceCode`).
- Magic link + WebAuthn wrappers (development mode, no browser WebAuthn API yet).
- Event stream helper (`eventsStream`, incremental polling).

## Stage 2 – Browser integrations
- WebAuthn browser helpers (using `navigator.credentials`).
- Session watcher (auto-refresh + background polling) + React hooks (`useAuth`).
- CLI bundler (Vite plug-in) for environment injection.

## Stage 3 – Node/Edge SSR
- Middleware pro Next.js/Nuxt, cookie storage, token encryption.
- Device-code CLI utility (node binary) pro headless IoT provisioning.

## Stage 4 – Advanced Security
- Built-in rate-limit/backoff, telemetry (OpenTelemetry spans), encryption of stored tokens (delegates to `blackcat-crypto`).
- Offline queueing pro magic link / mobility.
