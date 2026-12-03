import { browser } from 'wxt/browser';

export async function closeCurrentTab(): Promise<void> {
  try {
    const tab = await browser.tabs.getCurrent();
    if (tab?.id) {
      await browser.tabs.remove(tab.id);
      return;
    }
  } catch {
    // Fall through to window.close for a non-tab context.
  }
  window.close();
}
