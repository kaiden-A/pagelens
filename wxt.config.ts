import { defineConfig } from 'wxt';

// PageLens is deliberately permission-light. It never declares a content
// script or host permission; `activeTab` grants temporary access only after
// the user clicks the action, presses the shortcut, or uses the context menu.
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'PageLens — Page Inspector',
    short_name: 'PageLens',
    description: 'See what any page is made of: words, links, images, search details, accessibility, and technical checks. Private and local.',
    permissions: ['activeTab', 'scripting', 'storage', 'contextMenus'],
    action: {
      default_title: 'Inspect this page with PageLens',
    },
    commands: {
      'open-report': {
        suggested_key: { default: 'Alt+Shift+L' },
        description: 'Scan the current page and open the full PageLens report',
      },
    },
    minimum_chrome_version: '116',
  },
});
