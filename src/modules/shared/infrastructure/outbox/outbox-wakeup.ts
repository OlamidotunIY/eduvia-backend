export class OutboxWakeup {
  private static readonly listeners = new Set<() => void>();

  static subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  static notify(): void {
    if (this.listeners.size === 0) {
      return;
    }

    queueMicrotask(() => {
      for (const listener of this.listeners) {
        try {
          listener();
        } catch {
          // Non-fatal: the periodic cron sweep guarantees eventual delivery.
        }
      }
    });
  }
}
