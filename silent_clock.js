"use strict";

// The player uses the same media controls with or without a source video.
class SilentClock extends EventTarget {
  constructor(duration) {
    super();
    this.duration = duration;
    this.readyState = 4;
    this.paused = true;
    this.loop = false;
    this.volume = 1;
    this.offset = 0;
    this.started = 0;
  }

  get currentTime() {
    if (this.paused) return this.offset;
    const elapsed = this.offset + (performance.now() - this.started) / 1000;
    if (elapsed < this.duration) return elapsed;
    if (this.loop) return elapsed % this.duration;
    this.offset = this.duration;
    this.paused = true;
    this.dispatchEvent(new Event("pause"));
    return this.offset;
  }

  set currentTime(seconds) {
    this.offset = Math.max(0, Math.min(this.duration, seconds));
    this.started = performance.now();
  }

  async play() {
    if (!this.paused) return;
    if (this.offset >= this.duration) this.offset = 0;
    this.started = performance.now();
    this.paused = false;
    this.dispatchEvent(new Event("play"));
  }

  pause() {
    if (this.paused) return;
    const position = this.currentTime;
    if (this.paused) return;
    this.offset = position;
    this.paused = true;
    this.dispatchEvent(new Event("pause"));
  }
}

window.silentClock = new SilentClock(cuts.at(-1) / 59.94);
