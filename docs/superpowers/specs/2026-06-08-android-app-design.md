# Android App Design

**Date:** 2026-06-08
**Status:** Approved
**Approach:** Extend existing Expo/React Native mobile app (方案 A)

## Context

Multica 已有 iOS 移动端（Expo SDK 55 / React Native 0.83.6），需要添加 Android 支持。目标设备为 HarmonyOS 4.2（兼容 Android APK）。不发布 Google Play，通过侧载安装。

## Decision: 扩展现有 Expo 项目

在 `apps/mobile/` 中添加 Android 目标平台支持，100% 共享现有 TypeScript 代码。仅处理少量平台差异。

**选择理由：**
- 代码复用率最高，已有的 API client、WebSocket、TanStack Query、Zustand 全部复用
- Expo 原生支持 Android，配置成本低
- 不引入新 native module，不修改 shared packages

## Changes

### 1. Android Configuration (`apps/mobile/app.config.ts`)

添加 `android` 配置段：

```typescript
android: {
  package: "ai.multica.mobile",
  adaptiveIcon: {
    foregroundImage: "./assets/adaptive-icon.png",
    backgroundImage: "./assets/adaptive-icon-background.png",
  },
  versionCode: 1,
}
```

### 2. Android Assets (新增)

- `assets/adaptive-icon.png` — Android 自适应图标前景
- `assets/adaptive-icon-background.png` — 自适应图标背景（纯色）

### 3. API Client Fix (`apps/mobile/data/api.ts`)

两处硬编码改为动态平台检测：

```diff
- "X-Client-OS": "ios",
+ "X-Client-OS": Platform.OS,
```

### 4. Keyboard Behavior (8 files)

`KeyboardAvoidingView` 的 `behavior` 属性适配 Android：

```diff
- behavior={Platform.OS === "ios" ? "padding" : undefined}
+ behavior={Platform.OS === "ios" ? "padding" : "height"}
```

涉及文件：
- `app/(app)/[workspace]/new-issue.tsx`
- `app/(app)/[workspace]/search.tsx`
- `app/(app)/[workspace]/(tabs)/chat.tsx`
- `app/(app)/[workspace]/project/new.tsx`
- `app/(app)/[workspace]/project/[id]/edit.tsx`
- `app/(app)/[workspace]/issue/[id]/edit.tsx`
- `app/(auth)/login.tsx`
- `app/(auth)/verify.tsx`

### 5. Build Commands

```bash
# Android 模拟器开发
pnpm --filter @multica/mobile exec expo run:android

# 生成 APK（真机安装）
pnpm --filter @multica/mobile exec eas build --platform android --profile preview --local
```

### 6. Package.json Scripts (新增)

```json
"android:mobile": "concurrently \"pnpm --filter @multica/mobile exec expo start\" \"pnpm --filter @multica/mobile exec expo run:android\"",
"android:mobile:staging": "concurrently \"pnpm --filter @multica/mobile exec expo start --env staging\" \"pnpm --filter @multica/mobile exec expo run:android --env staging\""
```

## Architecture

```
┌─────────────────────────────────────────────┐
│              apps/mobile/ (Expo)             │
│                                             │
│  ┌─────────┐  ┌──────────┐  ┌───────────┐  │
│  │ iOS App │  │ Android  │  │ 共享代码   │  │
│  │ Target  │  │ Target   │  │ (100%)    │  │
│  └────┬────┘  └────┬─────┘  └─────┬─────┘  │
│       │            │              │         │
│  ┌────┴────────────┴──────────────┴──────┐  │
│  │  Expo Router / NativeWind / RNR       │  │
│  │  TanStack Query / Zustand / WS        │  │
│  └──────────────────┬────────────────────┘  │
└─────────────────────┼───────────────────────┘
                      │ HTTP + WebSocket
┌─────────────────────┼───────────────────────┐
│              Go Backend (server/)           │
│  Chi Router · PostgreSQL · Redis            │
└─────────────────────────────────────────────┘
```

- Android 与 iOS 共享 100% TypeScript 代码
- 平台差异通过 `Platform.OS` 条件分支处理（仅 8 处）
- 不引入新的 native module，不修改 shared packages
- 不修改 Go 后端 — API 已平台无关

## Scope Exclusions

- 推送通知（FCM）
- Android Widget / App Shortcuts
- Google Play 发布
- 修改 `packages/core/`、`packages/ui/`、`packages/views/`
- 修改 Go 后端

## Risk Assessment

| 风险 | 概率 | 影响 | 应对 |
|------|------|------|------|
| HarmonyOS AOA 层 WebSocket 断连 | 中 | 实时功能失效 | 增强重连策略，添加心跳检测 |
| Android 键盘遮挡输入框 | 高 | 编辑体验差 | KeyboardAvoidingView 适配 |
| Android 状态栏/安全区域渲染差异 | 中 | 布局错位 | 真机验证时逐一修复 |
| Expo SDK 55 某些 API 在 Android 上行为不一致 | 低 | 功能异常 | 逐页验证，必要时 platform-specific 分支 |

## Verification Checklist

**P0 — 必须通过：**
- 登录/注册流程
- Issue 列表加载与滚动
- Issue 详情查看与编辑
- WebSocket 实时更新
- 创建/编辑 issue
- 导航与 Tab 切换

**P1 — 重要：**
- 搜索功能
- Chat 会话列表与消息
- Project 列表与详情
- 图片/文档上传
- 下拉刷新与加载更多

**P2 — 验证即可：**
- Inbox 通知
- Dashboard 数据展示
- 设置页面
- 手势操作（滑动、长按）

## Dev Environment

- Android Studio 已安装
- `$HOME/Library/Android/sdk` 已存在
- 推荐模拟器：Pixel 7, API 34, ARM64
- 真机：HarmonyOS 4.2，通过 adb install 侧载 APK
