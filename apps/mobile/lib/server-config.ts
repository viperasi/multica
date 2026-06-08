import * as SecureStore from "expo-secure-store";

const SERVER_CONFIG_KEY = "server-config";

interface ServerConfig {
  schemaVersion: 1;
  apiUrl: string;
}

const DEFAULT_API_URL = process.env.EXPO_PUBLIC_API_URL ?? "";

let cachedUrl: string | undefined;

function loadServerUrl(): string | null {
  try {
    const raw = SecureStore.getItem(SERVER_CONFIG_KEY);
    if (!raw) return null;
    const config: ServerConfig = JSON.parse(raw);
    if (config.schemaVersion !== 1 || typeof config.apiUrl !== "string") {
      return null;
    }
    return config.apiUrl;
  } catch {
    return null;
  }
}

export function getEffectiveApiUrl(): string {
  if (cachedUrl === undefined) {
    cachedUrl = loadServerUrl() || DEFAULT_API_URL;
  }
  if (!cachedUrl) {
    throw new Error(
      "No API URL configured. Set EXPO_PUBLIC_API_URL or configure a server URL in the app.",
    );
  }
  return cachedUrl;
}

export async function setServerUrl(url: string): Promise<void> {
  const normalized = validateUrl(url);
  const config: ServerConfig = { schemaVersion: 1, apiUrl: normalized };
  await SecureStore.setItemAsync(SERVER_CONFIG_KEY, JSON.stringify(config));
  cachedUrl = normalized;
}

export async function clearServerUrl(): Promise<void> {
  await SecureStore.deleteItemAsync(SERVER_CONFIG_KEY);
  cachedUrl = undefined;
}

export function getCurrentConfiguredUrl(): string | null {
  return loadServerUrl();
}

export function getDefaultApiUrl(): string {
  return DEFAULT_API_URL;
}

function validateUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) {
    throw new Error("URL cannot be empty");
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Invalid URL format");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("URL must use http or https");
  }
  parsed.search = "";
  parsed.hash = "";
  return parsed.toString().replace(/\/+$/, "");
}
