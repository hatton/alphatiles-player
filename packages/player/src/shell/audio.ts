/**
 * Plays one clip at a time. `play` resolves when the clip ends, fails, is blocked by the browser's
 * autoplay rule, or is stopped by another clip.
 */
export class AudioSequencer {
  private current: { audio: HTMLAudioElement; done: () => void } | undefined;
  private run = 0;

  /** Runs the steps one after the other. `stop` ends the sequence: the steps that have not begun are left out. */
  async sequence(steps: (() => Promise<void>)[]): Promise<void> {
    const run = this.run;
    for (const step of steps) {
      if (run !== this.run) return;
      await step();
    }
  }

  /** Plays a clip, then waits `pauseMs` more. */
  play(url: string | undefined, pauseMs = 0): Promise<void> {
    this.silence();
    if (!url) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const audio = new Audio(url);
      const done = () => {
        clearTimeout(timer);
        if (this.current?.audio === audio) this.current = undefined;
        resolve();
      };
      let timer = setTimeout(done, 15000);
      this.current = { audio, done };
      audio.addEventListener("ended", () => {
        clearTimeout(timer);
        timer = setTimeout(done, pauseMs);
      });
      audio.addEventListener("error", done);
      audio.play().catch(done);
    });
  }

  stop(): void {
    this.run++;
    this.silence();
  }

  private silence(): void {
    const c = this.current;
    if (!c) return;
    this.current = undefined;
    c.audio.pause();
    c.done();
  }

  get isPlaying(): boolean {
    return this.current !== undefined;
  }
}
