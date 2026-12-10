// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  platform: "android" as "android" | "ios",
  sheetCalls: [] as { options: unknown; callback: (i: number) => void }[],
}));

vi.mock("react-native", () => ({
  Platform: {
    get OS() {
      return state.platform;
    },
  },
  ActionSheetIOS: {
    showActionSheetWithOptions: (
      options: unknown,
      callback: (i: number) => void,
    ) => {
      state.sheetCalls.push({ options, callback });
    },
  },
}));

import { actionSheetStore } from "@/lib/show-action-sheet";
import {
  dismissActionSheet,
  isActionSheetOptionDestructive,
  selectActionSheetOption,
  showActionSheet,
} from "@/lib/show-action-sheet";

const menu = {
  options: ["Cancel", "Reply", "Copy", "Delete"],
  cancelButtonIndex: 0,
  destructiveButtonIndex: 3,
  title: "MUL-123",
};

describe("showActionSheet", () => {
  beforeEach(() => {
    state.platform = "android";
    state.sheetCalls = [];
    actionSheetStore.setState({ sheet: null });
  });

  it("presents to the host store on Android", () => {
    const onSelect = vi.fn();
    showActionSheet(menu, onSelect);
    expect(actionSheetStore.getState().sheet).toEqual({
      options: menu,
      onSelect,
    });
    expect(state.sheetCalls).toEqual([]);
  });

  it("replaces a presented sheet (nested present from a callback)", () => {
    showActionSheet(menu, vi.fn());
    const second = { options: ["A", "B"], cancelButtonIndex: 1 };
    const onSelect = vi.fn();
    showActionSheet(second, onSelect);
    expect(actionSheetStore.getState().sheet).toEqual({
      options: second,
      onSelect,
    });
  });

  it("passes options verbatim to ActionSheetIOS on iOS and leaves the host closed", () => {
    state.platform = "ios";
    const onSelect = vi.fn();
    showActionSheet(menu, onSelect);
    expect(state.sheetCalls).toEqual([{ options: menu, callback: onSelect }]);
    expect(actionSheetStore.getState().sheet).toBeNull();
  });
});

describe("selectActionSheetOption", () => {
  beforeEach(() => {
    state.platform = "android";
    actionSheetStore.setState({ sheet: null });
  });

  it("closes the sheet and reports the chosen index", () => {
    const onSelect = vi.fn();
    showActionSheet(menu, onSelect);
    const sheet = actionSheetStore.getState().sheet!;
    selectActionSheetOption(sheet, 2);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(2);
    expect(actionSheetStore.getState().sheet).toBeNull();
  });

  it("routes a cancel-row tap to onSelect(cancelButtonIndex)", () => {
    const onSelect = vi.fn();
    showActionSheet(menu, onSelect);
    const sheet = actionSheetStore.getState().sheet!;
    selectActionSheetOption(sheet, 0);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(0);
    expect(actionSheetStore.getState().sheet).toBeNull();
  });
});

describe("dismissActionSheet", () => {
  beforeEach(() => {
    state.platform = "android";
    actionSheetStore.setState({ sheet: null });
  });

  it("reports the cancel index when the menu has one (backdrop / back key)", () => {
    const onSelect = vi.fn();
    showActionSheet(menu, onSelect);
    dismissActionSheet(actionSheetStore.getState().sheet!);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(0);
    expect(actionSheetStore.getState().sheet).toBeNull();
  });

  it("reports nothing when the menu has no cancel option", () => {
    const onSelect = vi.fn();
    showActionSheet({ options: ["Go"] }, onSelect);
    dismissActionSheet(actionSheetStore.getState().sheet!);
    expect(onSelect).not.toHaveBeenCalled();
    expect(actionSheetStore.getState().sheet).toBeNull();
  });
});

describe("isActionSheetOptionDestructive", () => {
  it("matches a single index", () => {
    expect(
      isActionSheetOptionDestructive(
        { options: ["a", "b"], destructiveButtonIndex: 1 },
        1,
      ),
    ).toBe(true);
    expect(
      isActionSheetOptionDestructive(
        { options: ["a", "b"], destructiveButtonIndex: 1 },
        0,
      ),
    ).toBe(false);
  });

  it("matches any index in a list", () => {
    expect(
      isActionSheetOptionDestructive(
        { options: ["a", "b", "c"], destructiveButtonIndex: [1, 2] },
        2,
      ),
    ).toBe(true);
    expect(
      isActionSheetOptionDestructive(
        { options: ["a", "b", "c"], destructiveButtonIndex: [1, 2] },
        0,
      ),
    ).toBe(false);
  });

  it("is false without the option or with undefined", () => {
    expect(isActionSheetOptionDestructive({ options: ["a"] }, 0)).toBe(false);
    expect(
      isActionSheetOptionDestructive(
        { options: ["a"], destructiveButtonIndex: undefined },
        0,
      ),
    ).toBe(false);
  });
});
