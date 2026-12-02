import type { TerminalTab } from './sessionReducer';

/** Split tabs into those shown in the strip and those in the overflow menu, keeping the active tab visible. */
export function splitVisibleTabs(tabs: TerminalTab[], activeTabId: string, maxVisible: number) {
  if (tabs.length <= maxVisible) {
    return { visibleTabs: tabs, hiddenTabs: [] as TerminalTab[] };
  }
  let slice = tabs.slice(0, maxVisible);
  if (!slice.some((t) => t.tabId === activeTabId)) {
    const activeObj = tabs.find((t) => t.tabId === activeTabId);
    if (activeObj && maxVisible >= 2) {
      slice = [...tabs.slice(0, maxVisible - 1), activeObj];
    }
  }
  const visibleSet = new Set(slice.map((t) => t.tabId));
  return {
    visibleTabs: slice,
    hiddenTabs: tabs.filter((t) => !visibleSet.has(t.tabId)),
  };
}
