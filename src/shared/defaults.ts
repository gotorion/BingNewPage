import type { Settings } from './types';

export function createDefaultSettings(): Settings {
  return {
    schemaVersion: 1,
    appearance: {
      background: { kind: 'bing-daily' },
    },
  };
}
