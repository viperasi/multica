/**
 * Tests for the mobile attachment URL resolver. The with-base helper is
 * exercised as a pure function; the bound `resolveAttachmentUrl` now
 * resolves its base per call through `lib/server-config` (in-app configured
 * address first, compile-time `EXPO_PUBLIC_API_URL` as fallback), which the
 * fake SecureStore exercises through the real server-config code.
 *
 * Coverage target: every branch the call sites in the app rely on —
 *   - `comment-attachment-list.tsx`         → file chip Linking.openURL
 *   - `markdown-image.tsx`                  → mc:// + RN image loader
 *   - `composer-attachment-row.tsx`         → completed non-image chip
 *                                             tap → Linking.openURL
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

// server-config reads the compile-time default once at module load and the
// configured address from SecureStore; both are pinned here.
vi.hoisted(() => {
  process.env.EXPO_PUBLIC_API_URL = "https://env.example.test";
});
const configured = vi.hoisted(() => ({ value: null as string | null }));
vi.mock("expo-secure-store", () => ({
  getItem: (key: string) =>
    configured.value === null
      ? null
      : JSON.stringify({ schemaVersion: 1, apiUrl: configured.value }),
  setItemAsync: async (_key: string, value: string) => {
    configured.value = JSON.parse(value).apiUrl;
  },
  deleteItemAsync: async () => {
    configured.value = null;
  },
}));

import {
  resolveAttachmentUrl,
  resolveAttachmentUrlWithBase,
} from "./attachment-url";
import { clearServerUrl, setServerUrl } from "./server-config";

describe("resolveAttachmentUrlWithBase", () => {
  const BASE = "https://api.example.test";

  it("prepends the API base for a server-relative path", () => {
    expect(
      resolveAttachmentUrlWithBase("/api/attachments/att-1/download", BASE),
    ).toBe("https://api.example.test/api/attachments/att-1/download");
  });

  it("trims a trailing slash on the API base before joining", () => {
    expect(
      resolveAttachmentUrlWithBase(
        "/api/attachments/att-1/download",
        "https://api.example.test/",
      ),
    ).toBe("https://api.example.test/api/attachments/att-1/download");
  });

  it("passes an absolute https URL through unchanged (CloudFront / presigned)", () => {
    const signed =
      "https://cdn.example.test/att-1.bin?Policy=p&Signature=s&Key-Pair-Id=k";
    expect(resolveAttachmentUrlWithBase(signed, BASE)).toBe(signed);
  });

  it("passes an absolute http URL through unchanged (self-hosted dev)", () => {
    expect(
      resolveAttachmentUrlWithBase("http://localhost:8080/file.bin", BASE),
    ).toBe("http://localhost:8080/file.bin");
  });

  it("returns null for nullish or empty input", () => {
    expect(resolveAttachmentUrlWithBase(null, BASE)).toBeNull();
    expect(resolveAttachmentUrlWithBase(undefined, BASE)).toBeNull();
    expect(resolveAttachmentUrlWithBase("", BASE)).toBeNull();
  });

  it("keeps a relative path unchanged when the base is empty (web same-origin convention)", () => {
    // Mirrors `packages/core/workspace/avatar-url.ts` semantics for the
    // empty-base case — the host platform resolves the path against its
    // own document/page origin. RN doesn't have one, but exercising this
    // branch keeps the contract explicit.
    expect(
      resolveAttachmentUrlWithBase("/api/attachments/att-1/download", ""),
    ).toBe("/api/attachments/att-1/download");
  });
});

describe("composer file chip — completed non-image attachment", () => {
  // MUL-2976 (PR #3747 follow-up): when `api.uploadFile(...)` finishes on
  // a non-CloudFront deployment the returned `attachment.download_url` is
  // a server-relative path. `composer-attachment-row.tsx` taps that value
  // straight into `Linking.openURL` — and iOS rejects relative URLs with
  // "Cannot open URL". The fix wraps the value with `resolveAttachmentUrl`
  // before handing it to Linking; this test pins the behaviour we rely on.
  const BASE = "https://api.example.test";
  // Mirrors `ComposerAttachmentItem` after a successful non-image upload.
  const completedFileChip = {
    localId: "local-1",
    localUri: "file:///private/var/.../IMG_0001.pdf",
    filename: "report.pdf",
    mimeType: "application/pdf",
    status: "completed" as const,
    id: "att-42",
    url: "mc://file/att-42",
    downloadUrl: "/api/attachments/att-42/download",
  };

  it("resolves a server-relative downloadUrl against the API base", () => {
    expect(
      resolveAttachmentUrlWithBase(completedFileChip.downloadUrl, BASE),
    ).toBe("https://api.example.test/api/attachments/att-42/download");
  });

  it("preserves an absolute downloadUrl returned by CloudFront / presign", () => {
    const cloudFront = {
      ...completedFileChip,
      downloadUrl:
        "https://cdn.example.test/att-42.pdf?Signature=s&Key-Pair-Id=k",
    };
    expect(
      resolveAttachmentUrlWithBase(cloudFront.downloadUrl, BASE),
    ).toBe(cloudFront.downloadUrl);
  });

  it("returns null when the upload hasn't populated downloadUrl yet (no Linking call)", () => {
    // Mirrors a `completed` chip that arrived before the server response
    // (defensive; in practice `completed` implies downloadUrl is set).
    const partial = { ...completedFileChip, downloadUrl: undefined };
    expect(resolveAttachmentUrlWithBase(partial.downloadUrl, BASE)).toBeNull();
  });
});

describe("resolveAttachmentUrl (server-config bound)", () => {
  // Drives the real server-config (set/clear) so the in-memory cache the
  // resolver reads is exercised exactly as the login screen drives it.
  beforeEach(async () => {
    await clearServerUrl();
  });

  it("falls back to the compile-time env URL when nothing is configured", () => {
    expect(resolveAttachmentUrl("/api/attachments/att-1/download")).toBe(
      "https://env.example.test/api/attachments/att-1/download",
    );
  });

  it("prefers the in-app configured address over the compile-time env", async () => {
    await setServerUrl("https://configured.example.test");
    expect(resolveAttachmentUrl("/api/attachments/att-1/download")).toBe(
      "https://configured.example.test/api/attachments/att-1/download",
    );
  });

  it("returns to the compile-time env URL after the configured address is cleared", async () => {
    await setServerUrl("https://configured.example.test");
    expect(resolveAttachmentUrl("/api/x")).toBe("https://configured.example.test/api/x");
    await clearServerUrl();
    expect(resolveAttachmentUrl("/api/x")).toBe("https://env.example.test/api/x");
  });

  it("matches the with-base form for an absolute URL regardless of base", async () => {
    await setServerUrl("https://configured.example.test");
    const absolute = "https://cdn.example.test/file.pdf?Signature=s";
    expect(resolveAttachmentUrl(absolute)).toBe(absolute);
  });

  it("returns null for empty input", () => {
    expect(resolveAttachmentUrl(undefined)).toBeNull();
    expect(resolveAttachmentUrl(null)).toBeNull();
    expect(resolveAttachmentUrl("")).toBeNull();
  });
});
