/**
 * Android action-sheet host for `showActionSheet`
 * (lib/show-action-sheet.ts). Mounted once in app/_layout.tsx so any
 * screen — including screens presented as sheets/modals — can open a
 * menu. iOS never populates the store (the helper goes straight to the
 * native iOS sheet), so this stays dormant there.
 *
 * Mirrors the native iOS sheet: option group (optional title/message),
 * detached bold cancel row, destructive rows in the destructive color.
 * Only the dimmed area above the sheet is a dismiss target — tapping the
 * sheet itself, title included, is inert like on iOS — and the system
 * back button dismisses via `dismissActionSheet`. Styling follows the
 * local sheet pattern (components/chat/agent-picker-sheet.tsx) with
 * semantic tokens, bottom-anchored like an Android bottom sheet.
 */
import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "zustand";
import { cn } from "@/lib/utils";
import { continuousCorners } from "@/lib/radius";
import { useT } from "@/lib/i18n";
import {
  actionSheetStore,
  dismissActionSheet,
  isActionSheetOptionDestructive,
  selectActionSheetOption,
  type PendingActionSheet,
} from "@/lib/show-action-sheet";

export function ActionSheetHost() {
  const sheet = useStore(actionSheetStore, (s) => s.sheet);
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={sheet !== null}
      transparent
      animationType="fade"
      onRequestClose={() => sheet && dismissActionSheet(sheet)}
    >
      {sheet ? (
        <View className="flex-1 bg-black/40">
          <Pressable
            className="flex-1"
            onPress={() => dismissActionSheet(sheet)}
          />
          <View
            className="px-3"
            style={{ paddingBottom: insets.bottom + 12 }}
          >
            <ActionSheetMenu sheet={sheet} />
          </View>
        </View>
      ) : null}
    </Modal>
  );
}

function ActionSheetMenu({ sheet }: { sheet: PendingActionSheet }) {
  const { options, title, message, cancelButtonIndex } = sheet.options;
  // Render order decides separators, not the original index: the cancel
  // option is skipped, so with cancel at index 0 every remaining row would
  // otherwise draw a top border (a double line under the title, or a stray
  // line on the first row of an untitled menu).
  const rendered = options
    .map((label, index) => ({ label, index }))
    .filter(({ index }) => index !== cancelButtonIndex);

  return (
    <View accessibilityRole="menu" className="gap-2">
      <View
        className="bg-popover rounded-xl overflow-hidden"
        style={continuousCorners}
      >
        {title ? (
          <View className="px-4 pt-3 pb-2 border-b border-border">
            <Text className="text-xs font-medium text-muted-foreground text-center">
              {title}
            </Text>
            {message ? (
              <Text className="text-xs text-muted-foreground text-center mt-0.5">
                {message}
              </Text>
            ) : null}
          </View>
        ) : null}
        {rendered.map(({ label, index }, position) => (
          <ActionSheetItem
            key={index}
            label={label}
            destructive={isActionSheetOptionDestructive(sheet.options, index)}
            withTopBorder={position > 0}
            onPress={() => selectActionSheetOption(sheet, index)}
          />
        ))}
      </View>
      {cancelButtonIndex !== undefined ? (
        <View
          className="bg-popover rounded-xl overflow-hidden"
          style={continuousCorners}
        >
          <ActionSheetItem
            label={options[cancelButtonIndex] ?? ""}
            isCancel
            onPress={() => selectActionSheetOption(sheet, cancelButtonIndex)}
          />
        </View>
      ) : null}
    </View>
  );
}

function ActionSheetItem({
  label,
  destructive = false,
  isCancel = false,
  withTopBorder = false,
  onPress,
}: {
  label: string;
  destructive?: boolean;
  isCancel?: boolean;
  withTopBorder?: boolean;
  onPress: () => void;
}) {
  const { t } = useT("common");

  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityLabel={
        destructive ? `${label} (${t("actions.destructive_hint")})` : label
      }
      onPress={onPress}
      className={cn(
        "px-4 py-3.5 active:bg-secondary",
        withTopBorder && "border-t border-border",
      )}
    >
      <Text
        className={cn(
          "text-center text-base",
          destructive ? "text-destructive" : "text-foreground",
          isCancel && "font-semibold",
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}
