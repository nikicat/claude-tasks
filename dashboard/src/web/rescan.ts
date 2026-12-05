// Rescan reloads the board and keeps the view, which lives in the URL
// (ui.md, "Layout").

import { useRouter } from '@tanstack/react-router';
import { useCallback, useRef, useState } from 'react';
import { UNSTABLE_ToastQueue as ToastQueue } from 'react-aria-components';

import { errorText } from './text.ts';
import { rootRoute } from './use-view.ts';

export interface Rescan {
  // True while a Rescan is loading. False otherwise.
  scanning: boolean;
  // The error messages of the Rescans that failed.
  failures: ToastQueue<string>;
  // Starts a Rescan. Does nothing while one is loading.
  run(): void;
}

export function useRescan(): Rescan {
  const router = useRouter();
  const { source } = rootRoute.useRouteContext();
  const [failures] = useState(() => new ToastQueue<string>());
  const [scanning, setScanning] = useState(false);
  const busy = useRef(false);
  const run = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    setScanning(true);
    void (async () => {
      try {
        await source.reload();
        await router.invalidate();
      } catch (error) {
        failures.add(errorText(error));
      } finally {
        busy.current = false;
        setScanning(false);
      }
    })();
  }, [router, source, failures]);
  return { scanning, failures, run };
}
