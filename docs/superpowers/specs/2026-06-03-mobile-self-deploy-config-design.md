# Mobile Self-Deploy Server URL Configuration

## Problem

Mobile app's API URL (`EXPO_PUBLIC_API_URL`) is baked in at build time. Self-hosted users cannot point the mobile app at their own backend without rebuilding. Desktop already supports this via `~/.multica/desktop.json` + IPC (commit `3cd72a53`).

## Scope

- Login page UI for configuring a custom server URL
- Runtime persistence via `expo-secure-store`
- `api.ts` reads the custom URL on every request (dynamic base URL)
- Restart required for changes to take effect

Out of scope: WS URL auto-derivation from custom API URL (follow-up), settings page entry point.

## Design

### 1. `lib/server-config.ts` — storage + validation

New file. Three functions:

- **`getServerUrl(): string | null`** — reads from SecureStore key `server-config`. Stored as JSON `{ schemaVersion: 1, apiUrl }`. Returns `apiUrl` or `null`.
- **`setServerUrl(url: string): void`** — validates URL (must be valid, protocol http/https, no trailing slash/query/hash), writes to SecureStore.
- **`getEffectiveApiUrl(): string`** — returns `getServerUrl() ?? process.env.EXPO_PUBLIC_API_URL`. Throws if neither is available.

Validation mirrors desktop's `normalizeHttpUrl` in `apps/desktop/src/shared/runtime-config.ts`.

### 2. `data/api.ts` — dynamic base URL

- Remove module-level `const API_URL` and its throw-on-empty guard.
- In `fetch()` method: `const baseUrl = getEffectiveApiUrl()` before constructing the full URL.
- In `uploadFile()`: same change.
- If `getEffectiveApiUrl()` throws (no URL at all), the error surfaces naturally.

### 3. Login page — inline config UI

In `app/(auth)/login.tsx`, below the "Send code" button:

- A `<Pressable>` link "配置服务器地址" (matches desktop wording).
- Tapping toggles an inline section with:
  - `TextField` pre-filled with current URL (custom if set, else `EXPO_PUBLIC_API_URL`).
  - "保存" button — calls `setServerUrl()`, shows success message.
  - "恢复默认" button (visible only when custom URL is set) — clears config.
  - Error text for validation failures.
- Success message: "配置已保存，请重启应用以使新配置生效。"
- No new `components/ui/` primitives — inline `<View>` + `<Text>` + `<Pressable>` with tokens.

### Files changed

| File | Change |
|---|---|
| `apps/mobile/lib/server-config.ts` | New — storage + validation |
| `apps/mobile/data/api.ts` | Dynamic base URL via `getEffectiveApiUrl()` |
| `apps/mobile/app/(auth)/login.tsx` | Inline server config UI |

### Why SecureStore

Already used for auth token and theme preference. Encrypted, simple key-value API, no file-system permissions needed. Key `server-config` is a single JSON string.

### Why restart-required over instant-switch

Matches the desktop UX. Avoids complex state cascades (in-flight requests, WS reconnection, query cache invalidation) from a mid-session URL change. The user is on the login page when configuring — restarting is natural.

### Why not a Zustand store

One string value read synchronously from SecureStore. A store adds state management overhead for zero benefit. If the config grows (more fields, UI observers), extract then.
