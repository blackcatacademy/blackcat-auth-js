# @blackcat/auth (TypeScript SDK)

Lehký klient pro `blackcat-auth` HTTP API. Místo ad-hoc `fetch()` volání nabízí pohodlné třídy a helpery pro:

- password grant (`/login` / `/token`)
- refresh / client credentials
- device-code flow (`/device/*`)
- magic-link request/consume
- WebAuthn registraci/přihlášení
- session/misc endpoints (`/session`, `/userinfo`, `/events/stream`)

## Instalace

```bash
npm install @blackcat/auth
```

## Použití

```ts
import { AuthClient } from '@blackcat/auth';

const auth = new AuthClient({ baseUrl: 'https://auth.example.com' });
const pair = await auth.passwordGrant('user@example.com', 'secret');
const userinfo = await auth.userinfo(pair.accessToken);

const magicLink = await auth.requestMagicLink('user@example.com');
await auth.consumeMagicLink(magicLink.token);
```

Podrobnosti v `docs/ROADMAP.md`. SDK je navrženo tak, aby automaticky pracovalo s odpověďmi `blackcat-auth` (token pairs, session list). Každá metoda vrací typed promisy a lze ji snadno rozšířit.
