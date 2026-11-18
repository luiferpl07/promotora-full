/**
 * Tiny handshake between the page curtain and the page underneath it.
 *
 * While the curtain covers the screen, pages queue their entrance instead of
 * playing it unseen. When the curtain starts lifting it calls `releasePage()`
 * and every queued entrance runs in step with it.
 */

type Callback = () => void;

// The very first paint happens under the intro curtain.
let covered = typeof window !== "undefined";
const queue = new Set<Callback>();

export function isPageCovered() {
  return covered;
}

export function markPageCovered() {
  covered = true;
}

export function releasePage() {
  covered = false;
  const pending = Array.from(queue);
  queue.clear();
  pending.forEach((cb) => cb());
}

/** Runs `cb` now if the page is visible, or as soon as the curtain lifts. */
export function onPageReveal(cb: Callback): () => void {
  if (!covered) {
    cb();
    return () => {};
  }
  queue.add(cb);
  return () => {
    queue.delete(cb);
  };
}
