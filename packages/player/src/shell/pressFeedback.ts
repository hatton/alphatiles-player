import { useEffect } from "react";

/** The shortest time that a press shows, so that a quick tap is seen too. */
export const PRESS_MS = 120;

/**
 * Marks the button under a pointer with `data-pressed` from the press until its release, and for
 * PRESS_MS at least. Many presses lock the board at once, and a disabled button takes no `:active`
 * style, so the styles for a pressed button go by this attribute.
 */
export function trackPresses(root: HTMLElement): () => void {
  const release = new Map<Element, () => void>();
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const button = (e.target as Element).closest("button");
    if (!button || button.disabled) return;
    release.get(button)?.();
    const pressedAt = performance.now();
    button.dataset.pressed = "";
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clear = () => {
      clearTimeout(timer);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      delete button.dataset.pressed;
      release.delete(button);
    };
    const onUp = (up: PointerEvent) => {
      if (up.pointerId === e.pointerId) timer = setTimeout(clear, Math.max(0, pressedAt + PRESS_MS - performance.now()));
    };
    release.set(button, clear);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };
  root.addEventListener("pointerdown", onDown);
  return () => {
    root.removeEventListener("pointerdown", onDown);
    for (const clear of [...release.values()]) clear();
  };
}

export function usePressFeedback(root: HTMLElement | null): void {
  useEffect(() => (root ? trackPresses(root) : undefined), [root]);
}
