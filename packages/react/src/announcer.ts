export interface Announcer {
  announce(message: string): void;
  dispose(): void;
}

/**
 * Rate-limits messages for a live region. The first goes out straight away;
 * during a burst (a held Shift+arrow, say) only the latest survives, at most
 * one per interval, so a screen reader isn't left reading out a backlog.
 */
export function createAnnouncer(
  emit: (message: string) => void,
  intervalMs = 500,
): Announcer {
  let pending: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const tick = () => {
    timer = undefined;
    if (pending === null) return;
    const message = pending;
    pending = null;
    send(message);
  };
  const send = (message: string) => {
    timer = setTimeout(tick, intervalMs);
    emit(message);
  };

  return {
    announce(message) {
      if (timer === undefined) send(message);
      else pending = message;
    },
    dispose() {
      clearTimeout(timer);
      timer = undefined;
      pending = null;
    },
  };
}
