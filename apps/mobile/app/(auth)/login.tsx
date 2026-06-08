import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";
import { Button } from "@/components/ui/button";
import { MulticaLogo } from "@/components/brand/multica-logo";
import { useAuthStore } from "@/data/auth-store";
import { i18n, useT } from "@/lib/i18n";
import { mapAuthError } from "@/lib/auth-error";
import {
  getCurrentConfiguredUrl,
  getDefaultApiUrl,
  setServerUrl,
  clearServerUrl,
} from "@/lib/server-config";

function ServerConfigSection() {
  const configuredUrl = getCurrentConfiguredUrl();
  const defaultUrl = getDefaultApiUrl();
  const [expanded, setExpanded] = useState(false);
  const [url, setUrl] = useState(configuredUrl ?? defaultUrl);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await setServerUrl(url);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSaved(true);
    } catch (err) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    try {
      await clearServerUrl();
      setUrl(defaultUrl);
      setSaved(false);
      setError(null);
      void Haptics.selectionAsync();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleToggle = () => {
    const next = !expanded;
    setExpanded(next);
    if (next) {
      setUrl(configuredUrl ?? defaultUrl);
      setError(null);
      setSaved(false);
    }
  };

  return (
    <View className="items-center gap-3">
      <Pressable onPress={handleToggle} hitSlop={8}>
        <Text className="text-xs text-muted-foreground underline underline-offset-2">
          配置服务器地址
        </Text>
      </Pressable>

      {expanded && !saved ? (
        <View className="w-full gap-3">
          <TextField
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder="https://api.multica.ai"
            value={url}
            onChangeText={setUrl}
            editable={!saving}
            invalid={!!error}
          />
          {error ? (
            <Text className="text-sm text-destructive">{error}</Text>
          ) : null}
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Button
                variant="outline"
                size="sm"
                disabled={saving || !url.trim()}
                onPress={handleSave}
              >
                <Text>{saving ? "保存中..." : "保存"}</Text>
              </Button>
            </View>
            {configuredUrl ? (
              <View className="flex-1">
                <Button
                  variant="outline"
                  size="sm"
                  onPress={handleReset}
                >
                  <Text>恢复默认</Text>
                </Button>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      {expanded && saved ? (
        <View className="w-full gap-3">
          <Text className="text-sm text-muted-foreground text-center">
            配置已保存，请重启应用以使新配置生效。
          </Text>
          <Button
            variant="outline"
            size="sm"
            onPress={() => setExpanded(false)}
          >
            <Text>关闭</Text>
          </Button>
        </View>
      ) : null}
    </View>
  );
}

export default function Login() {
  const { t } = useT("auth");
  const sendCode = useAuthStore((s) => s.sendCode);
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    const trimmed = email.trim();
    if (!trimmed) return;
    void Haptics.selectionAsync();
    setSubmitting(true);
    setError(null);
    try {
      await sendCode(trimmed);
      router.push({ pathname: "/verify", params: { email: trimmed } });
    } catch (err) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(mapAuthError(err, t("login.send_failed"), (key) => i18n.t(`auth:${key}`)));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View className="flex-1 justify-center px-6 gap-6">
          <View className="items-center gap-3">
            <MulticaLogo size={30} />
            <View className="gap-1 items-center">
              <Text className="text-2xl font-semibold text-foreground">
                {t("login.title")}
              </Text>
              <Text className="text-sm text-muted-foreground text-center">
                {t("login.subtitle")}
              </Text>
            </View>
          </View>

          <View className="gap-3">
            <TextField
              autoCapitalize="none"
              autoComplete="email"
              autoFocus
              keyboardType="email-address"
              placeholder={t("login.email_placeholder")}
              value={email}
              onChangeText={setEmail}
              onSubmitEditing={onSubmit}
              returnKeyType="send"
              editable={!submitting}
              invalid={!!error}
            />
            {error ? (
              <Text className="text-sm text-destructive">{error}</Text>
            ) : null}
          </View>

          <Button
            size="lg"
            disabled={submitting || !email.trim()}
            onPress={onSubmit}
          >
            <Text>{submitting ? t("login.sending") : t("login.send_code")}</Text>
          </Button>

          <ServerConfigSection />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
