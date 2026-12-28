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

// The home intro leaves its title on screen for the hero to inherit.
let titleOnScreen = false;

export function isPageCovered() {
  return covered;
}

export function markPageCovered() {
  covered = true;
  titleOnScreen = false;
  heroReady = false;
}

export function releasePage({ title = false } = {}) {
  covered = false;
  titleOnScreen = title;
  const pending = Array.from(queue);
  queue.clear();
  pending.forEach((cb) => cb());
  titleOnScreen = false;
}

/** True only while entrances are released by an intro that built the title. */
export function isTitleOnScreen() {
  return titleOnScreen;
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

let heroReady = false;
const heroWaiting = new Set<Callback>();

/** The home photo or video can be shown. */
export function signalHeroReady() {
  heroReady = true;
  heroWaiting.forEach((cb) => cb());
  heroWaiting.clear();
}

/** Resolves when the home photo or video is ready, or after `timeout` ms. */
export function whenHeroReady(timeout: number): Promise<void> {
  if (heroReady) return Promise.resolve();
  return new Promise((resolve) => {
    heroWaiting.add(resolve);
    window.setTimeout(() => {
      heroWaiting.delete(resolve);
      resolve();
    }, timeout);
  });
}
