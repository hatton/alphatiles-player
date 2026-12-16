/**
 * Plays one clip at a time, like the Android MediaPlayer sequencing. `play` resolves when the clip
 * ends, fails, is blocked by the browser's autoplay rule, or is stopped by another clip.
 */
export class AudioSequencer {
  private current: { audio: HTMLAudioElement; done: () => void } | undefined;

  play(url: string | undefined): Promise<void> {
    this.stop();
    if (!url) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const audio = new Audio(url);
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        if (this.current?.audio === audio) this.current = undefined;
        resolve();
      };
      const timer = setTimeout(done, 15000);
      this.current = { audio, done };
      audio.addEventListener("ended", done);
      audio.addEventListener("error", done);
      audio.play().catch(done);
    });
  }

  stop(): void {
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
