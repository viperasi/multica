/**
 * Cross-platform action sheet — the one sanctioned way to open a short
 * action menu. `ActionSheetIOS` has no Android native module
 * (`ActionSheetManager` is iOS-only), so calling it on Android throws and
 * crashes release builds; this helper routes Android through
 * `ActionSheetHost` instead (components/ui/action-sheet-host.tsx, mounted
 * once in app/_layout.tsx).
 *
 * Contract mirrors the native iOS sheet: option tap → onSelect(index),
 * cancel row → onSelect(cancelButtonIndex), backdrop / system-back
 * dismissal → onSelect(cancelButtonIndex) when the menu declares one,
 * otherwise the callback never fires. iOS is a verbatim passthrough to
 * `ActionSheetIOS` — zero behavior change.
 *
 * `Alert.alert` is not an Android substitute: RN drops Android alert
 * buttons past the third (slice(0, 3)) and these menus carry up to 6
 * options.
 */
import { ActionSheetIOS, Platform } from "react-native";
import { createStore } from "zustand/vanilla";

export type ShowActionSheetOptions = {
  /** Option labels in display order, cancel option included. */
  options: string[];
  title?: string;
  message?: string;
  /** Index of the cancel option; dismissals route here. */
  cancelButtonIndex?: number;
  /** Option(s) rendered in the destructive style. */
  destructiveButtonIndex?: number | number[];
};

export type PendingActionSheet = {
  options: ShowActionSheetOptions;
  onSelect: (buttonIndex: number) => void;
};

/** Presented-sheet state; consumed by ActionSheetHost. Null = closed. */
export const actionSheetStore = createStore<{
  sheet: PendingActionSheet | null;
}>(() => ({ sheet: null }));

export function showActionSheet(
  options: ShowActionSheetOptions,
  onSelect: (buttonIndex: number) => void,
): void {
  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions(options, onSelect);
    return;
  }
  actionSheetStore.setState({ sheet: { options, onSelect } });
}

/** Host dispatch: an option row (or the cancel row) was tapped. */
export function selectActionSheetOption(
  sheet: PendingActionSheet,
  buttonIndex: number,
): void {
  actionSheetStore.setState({ sheet: null });
  sheet.onSelect(buttonIndex);
}

/** Host dispatch: backdrop tap or Android system back button. */
export function dismissActionSheet(sheet: PendingActionSheet): void {
  actionSheetStore.setState({ sheet: null });
  // Mirror iOS: dismissing unselected reads as choosing cancel. With no
  // cancel option there is nothing to report — iOS parks the callback in
  // that case too.
  if (sheet.options.cancelButtonIndex !== undefined) {
    sheet.onSelect(sheet.options.cancelButtonIndex);
  }
}

export function isActionSheetOptionDestructive(
  options: ShowActionSheetOptions,
  index: number,
): boolean {
  const { destructiveButtonIndex } = options;
  if (destructiveButtonIndex === undefined) return false;
  return Array.isArray(destructiveButtonIndex)
    ? destructiveButtonIndex.includes(index)
    : destructiveButtonIndex === index;
}
