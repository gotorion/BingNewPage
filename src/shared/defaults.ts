import { BING_HOME_URL } from './constants';
import type { Settings, Shortcut } from './types';

export const BUILTIN_BING_SHORTCUT_ID = 'builtin-bing';

export function createDefaultSettings(): Settings {
  return {
    schemaVersion: 1,
    appearance: {
      theme: 'system',
      background: { kind: 'default' },
      showShortcuts: true,
    },
    search: {
      openInNewTab: false,
    },
    shortcuts: {
      source: 'manual',
    },
  };
}

export function createDefaultShortcuts(): Shortcut[] {
  return [
    {
      id: BUILTIN_BING_SHORTCUT_ID,
      title: 'Bing',
      url: BING_HOME_URL,
    },
  ];
}
