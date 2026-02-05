import { useEffect, useCallback } from 'react';
import { Platform } from 'react-native';

type KeyHandler = () => void;

interface ShortcutConfig {
  key: string;
  meta?: boolean;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
}

export function useKeyboardShortcut(
  config: ShortcutConfig,
  handler: KeyHandler,
  enabled: boolean = true
) {
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!enabled) return;

      const matchesMeta = config.meta ? event.metaKey : !event.metaKey;
      const matchesCtrl = config.ctrl ? event.ctrlKey : !event.ctrlKey;
      const matchesShift = config.shift ? event.shiftKey : !event.shiftKey;
      const matchesAlt = config.alt ? event.altKey : !event.altKey;
      const matchesKey = event.key.toLowerCase() === config.key.toLowerCase();

      if (matchesMeta && matchesCtrl && matchesShift && matchesAlt && matchesKey) {
        event.preventDefault();
        handler();
      }
    },
    [config, handler, enabled]
  );

  useEffect(() => {
    // Only add keyboard listeners on web/macOS
    if (Platform.OS !== 'web' && Platform.OS !== 'macos') {
      return;
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [handleKeyDown]);
}

// Convenience hook for Cmd+N (new note)
export function useNewNoteShortcut(handler: KeyHandler, enabled: boolean = true) {
  useKeyboardShortcut({ key: 'n', meta: true }, handler, enabled);
}

// Convenience hook for Cmd+S (save/sync)
export function useSaveShortcut(handler: KeyHandler, enabled: boolean = true) {
  useKeyboardShortcut({ key: 's', meta: true }, handler, enabled);
}

// Convenience hook for Escape
export function useEscapeShortcut(handler: KeyHandler, enabled: boolean = true) {
  useKeyboardShortcut({ key: 'Escape' }, handler, enabled);
}
