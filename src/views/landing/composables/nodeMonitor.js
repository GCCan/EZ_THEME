export function createNodeMonitor(fetchNodes, groupNodes, { onSuccess, onFailure }) {
  const controller = new AbortController();
  const interval = 60_000;
  let visible = false;
  let pending = false;
  let lastAttempt = null;
  let timer;

  function schedule() {
    clearTimeout(timer);
    if (!visible || pending || controller.signal.aborted) return;
    const delay = lastAttempt === null ? 0 : Math.max(0, interval - (Date.now() - lastAttempt));
    timer = setTimeout(refresh, delay);
  }

  async function refresh() {
    if (pending || controller.signal.aborted) return;
    clearTimeout(timer);
    pending = true;
    try {
      const response = await fetchNodes(controller.signal);
      if (!controller.signal.aborted) onSuccess(groupNodes(response.data));
    } catch {
      if (!controller.signal.aborted) onFailure();
    } finally {
      pending = false;
      lastAttempt = Date.now();
      if (!controller.signal.aborted) {
        schedule();
      }
    }
  }

  return {
    refresh,
    setVisible(value) {
      visible = value;
      schedule();
    },
    stop() {
      clearTimeout(timer);
      controller.abort();
    }
  };
}
