# Android App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为现有 Expo iOS 移动端添加 Android 平台支持，生成可在 HarmonyOS 4.2 上运行的 APK。

**Architecture:** 扩展 `apps/mobile/` 项目，通过 Expo 的多平台支持直接复用 100% TypeScript 代码。改动限于：Android 配置段、API 客户端平台检测、键盘行为适配、构建脚本。

**Tech Stack:** Expo SDK 55, React Native 0.83.6, TypeScript

---

## File Structure

| Action | File | Responsibility |
|--------|------|----------------|
| Modify | `apps/mobile/app.config.ts` | 添加 android 配置段（package、adaptiveIcon） |
| Modify | `apps/mobile/data/api.ts` | 修复 2 处硬编码 "ios" 为 Platform.OS |
| Modify | `apps/mobile/app/(app)/[workspace]/new-issue.tsx` | 键盘行为适配 |
| Modify | `apps/mobile/app/(app)/[workspace]/search.tsx` | 键盘行为适配 |
| Modify | `apps/mobile/app/(app)/[workspace]/(tabs)/chat.tsx` | 键盘行为适配 |
| Modify | `apps/mobile/app/(app)/[workspace]/project/new.tsx` | 键盘行为适配 |
| Modify | `apps/mobile/app/(app)/[workspace]/project/[id]/edit.tsx` | 键盘行为适配 |
| Modify | `apps/mobile/app/(app)/[workspace]/issue/[id]/edit.tsx` | 键盘行为适配 |
| Modify | `apps/mobile/app/(auth)/login.tsx` | 键盘行为适配 |
| Modify | `apps/mobile/app/(auth)/verify.tsx` | 键盘行为适配 |
| Modify | `apps/mobile/package.json` | 添加 Android 构建脚本 |
| Create | `apps/mobile/assets/adaptive-icon.png` | Android 自适应图标前景 |
| Create | `apps/mobile/assets/adaptive-icon-background.png` | Android 自适应图标背景 |

---

### Task 1: Add Android configuration to app.config.ts

**Files:**
- Modify: `apps/mobile/app.config.ts:33-49`

- [ ] **Step 1: Add android config block after ios section**

In `apps/mobile/app.config.ts`, after the closing `},` of the `ios` block (line 49), add the `android` section:

```typescript
    android: {
      package: isProd
        ? "ai.multica.mobile"
        : isStaging
          ? "ai.multica.mobile.staging"
          : "ai.multica.mobile.dev",
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#ffffff",
      },
    },
```

The full config return should now read:

```typescript
  return {
    ...config,
    name: isProd
      ? "Multica"
      : isStaging
        ? "Multica (Staging)"
        : "Multica (Dev)",
    slug: "multica-mobile",
    version: "0.1.0",
    orientation: "portrait",
    userInterfaceStyle: "automatic",
    scheme: "multica",
    icon: "./assets/icon.png",
    ios: {
      supportsTablet: false,
      bundleIdentifier: isProd
        ? (process.env.EXPO_BUNDLE_IDENTIFIER_PROD ?? "ai.multica.mobile")
        : isStaging
          ? "ai.multica.mobile.staging"
          : (process.env.EXPO_BUNDLE_IDENTIFIER_DEV ?? "ai.multica.mobile.dev"),
    },
    android: {
      package: isProd
        ? "ai.multica.mobile"
        : isStaging
          ? "ai.multica.mobile.staging"
          : "ai.multica.mobile.dev",
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#ffffff",
      },
    },
    plugins: [
      // ... unchanged
```

- [ ] **Step 2: Verify config parses**

Run: `cd /Users/xumin/Documents/workspace/multica/multica_viperasi && pnpm --filter @multica/mobile exec expo config --type public 2>&1 | head -30`
Expected: JSON output containing `"android": {"package": "ai.multica.mobile.dev", ...}` without errors.

- [ ] **Step 3: Commit**

```bash
git add apps/mobile/app.config.ts
git commit -m "feat(mobile): add Android platform configuration"
```

---

### Task 2: Create Android adaptive icon assets

**Files:**
- Create: `apps/mobile/assets/adaptive-icon.png`
- Create: `apps/mobile/assets/adaptive-icon-background.png`

- [ ] **Step 1: Generate adaptive icon from existing icon**

The existing `apps/mobile/assets/icon.png` is a 1024x1024 icon. Copy it as the adaptive icon foreground (Expo will mask it to the Android adaptive icon shape):

```bash
cp apps/mobile/assets/icon.png apps/mobile/assets/adaptive-icon.png
```

- [ ] **Step 2: Create background image**

Create a plain white 1024x1024 PNG for the adaptive icon background. Using ImageMagick (install via `brew install imagemagick` if needed):

```bash
convert -size 1024x1024 xc:white apps/mobile/assets/adaptive-icon-background.png
```

If ImageMagick is not available, the `backgroundColor: "#ffffff"` in `app.config.ts` (from Task 1) serves as the fallback — this step is a nice-to-have, not a blocker.

- [ ] **Step 3: Commit**

```bash
git add apps/mobile/assets/adaptive-icon.png apps/mobile/assets/adaptive-icon-background.png
git commit -m "feat(mobile): add Android adaptive icon assets"
```

---

### Task 3: Fix API client hardcoded iOS platform header

**Files:**
- Modify: `apps/mobile/data/api.ts:1-15` (imports), `195`, `1192`

- [ ] **Step 1: Add Platform import**

At the top of `apps/mobile/data/api.ts`, add `Platform` to the React Native import. Find the existing React Native import block and add it. Since the file currently has no `react-native` import (it uses `fetch` directly), add a new import line after the existing imports:

```typescript
import { Platform } from "react-native";
```

Place this after the last `import type` block and before the first non-import code.

- [ ] **Step 2: Fix first hardcoded header (line 195)**

In the `fetch` method, change:

```typescript
      "X-Client-OS": "ios",
```

to:

```typescript
      "X-Client-OS": Platform.OS,
```

- [ ] **Step 3: Fix second hardcoded header (line 1192)**

In the `uploadFile` method, change:

```typescript
      "X-Client-OS": "ios",
```

to:

```typescript
      "X-Client-OS": Platform.OS,
```

- [ ] **Step 4: Verify typecheck passes**

Run: `cd /Users/xumin/Documents/workspace/multica/multica_viperasi && pnpm --filter @multica/mobile exec tsc --noEmit 2>&1 | tail -5`
Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/data/api.ts
git commit -m "fix(mobile): use dynamic platform detection instead of hardcoded iOS header"
```

---

### Task 4: Fix KeyboardAvoidingView behavior for Android

**Files:**
- Modify: `apps/mobile/app/(app)/[workspace]/new-issue.tsx:112`
- Modify: `apps/mobile/app/(app)/[workspace]/search.tsx:446`
- Modify: `apps/mobile/app/(app)/[workspace]/(tabs)/chat.tsx:391`
- Modify: `apps/mobile/app/(app)/[workspace]/project/new.tsx:181`
- Modify: `apps/mobile/app/(app)/[workspace]/project/[id]/edit.tsx:129`
- Modify: `apps/mobile/app/(app)/[workspace]/issue/[id]/edit.tsx:147`
- Modify: `apps/mobile/app/(auth)/login.tsx:159`
- Modify: `apps/mobile/app/(auth)/verify.tsx:75`

- [ ] **Step 1: Fix all 8 files**

In each of the 8 files listed above, replace:

```typescript
behavior={Platform.OS === "ios" ? "padding" : undefined}
```

with:

```typescript
behavior={Platform.OS === "ios" ? "padding" : "height"}
```

All 8 files already import both `KeyboardAvoidingView` and `Platform` from `react-native` — no import changes needed.

The exact files and line numbers:

1. `app/(app)/[workspace]/new-issue.tsx` — line 112
2. `app/(app)/[workspace]/search.tsx` — line 446
3. `app/(app)/[workspace]/(tabs)/chat.tsx` — line 391
4. `app/(app)/[workspace]/project/new.tsx` — line 181
5. `app/(app)/[workspace]/project/[id]/edit.tsx` — line 129
6. `app/(app)/[workspace]/issue/[id]/edit.tsx` — line 147
7. `app/(auth)/login.tsx` — line 159
8. `app/(auth)/verify.tsx` — line 75

- [ ] **Step 2: Verify no remaining instances**

Run: `grep -rn 'behavior={Platform.OS === "ios" ? "padding" : undefined}' apps/mobile/app/`
Expected: No output (all instances replaced).

- [ ] **Step 3: Verify typecheck passes**

Run: `pnpm --filter @multica/mobile exec tsc --noEmit 2>&1 | tail -5`
Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add apps/mobile/app/
git commit -m "fix(mobile): enable KeyboardAvoidingView for Android"
```

---

### Task 5: Add Android build scripts to package.json

**Files:**
- Modify: `apps/mobile/package.json:6-19`

- [ ] **Step 1: Add android scripts**

In `apps/mobile/package.json`, after the `"ios:device:prod:release"` script (line 16), add these new scripts:

```json
    "android": "expo run:android",
    "android:staging": "dotenv -e .env.staging -- cross-env APP_ENV=staging expo run:android",
    "android:device": "expo run:android --device",
    "android:device:staging": "dotenv -e .env.staging -- cross-env APP_ENV=staging expo run:android --device",
```

- [ ] **Step 2: Verify JSON is valid**

Run: `node -e "JSON.parse(require('fs').readFileSync('apps/mobile/package.json','utf8')); console.log('OK')"`
Expected: `OK`

- [ ] **Step 3: Commit**

```bash
git add apps/mobile/package.json
git commit -m "feat(mobile): add Android build scripts"
```

---

### Task 6: Verify Android build on emulator

**Files:** None (verification only)

- [ ] **Step 1: Ensure Android SDK is configured**

```bash
echo $ANDROID_HOME
ls $ANDROID_HOME/emulator
ls $ANDROID_HOME/platform-tools/adb
```

Expected: Paths exist and `adb` binary is present.

- [ ] **Step 2: Create Android emulator (if none exists)**

```bash
$ANDROID_HOME/emulator/emulator -list-avds
```

If no AVD is listed, create one:

```bash
$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager create avd \
  -n Pixel_7_API_34 \
  -k "system-images;android-34;google_apis;arm64-v8a" \
  -d "pixel_7"
```

If the system image is not installed:

```bash
$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager "system-images;android-34;google_apis;arm64-v8a"
```

- [ ] **Step 3: Build and launch on emulator**

```bash
cd /Users/xumin/Documents/workspace/multica/multica_viperasi
pnpm --filter @multica/mobile exec expo run:android
```

Expected: Expo prebuild generates `android/` directory, Gradle builds the APK, installs on emulator, app launches showing the login screen.

- [ ] **Step 4: Smoke test P0 items on emulator**

Verify on the running emulator:
- [ ] Login screen renders correctly
- [ ] Login flow works (enter credentials, authenticate)
- [ ] Issue list loads and scrolls
- [ ] Tab navigation works
- [ ] Issue detail view opens and displays content
- [ ] Keyboard appears without covering input fields (new issue, search, chat)

- [ ] **Step 5: Record any issues found**

Document any Android-specific rendering differences or bugs found during smoke testing for follow-up fixes.

---

## Self-Review

**Spec coverage:**
- Android configuration (app.config.ts) → Task 1 ✓
- Android assets → Task 2 ✓
- API client fix (X-Client-OS) → Task 3 ✓
- Keyboard behavior (8 files) → Task 4 ✓
- Build commands → Task 5 ✓
- Verification → Task 6 ✓

**Placeholder scan:** No TBD / TODO / "implement later" found. All code blocks are complete.

**Type consistency:** `Platform.OS` is used consistently (returns `"android"` | `"ios"` | `"web"`). No custom types introduced.
