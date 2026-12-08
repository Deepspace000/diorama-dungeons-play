// Keeps the picture smooth on slower machines: when frames come slowly it draws fewer pixels
// (the picture gets a little softer, which pixel art under a tilt-shift blur can take), and
// when there is plenty of time to spare it goes back up.
export class Governor {
  constructor(renderer, lens) {
    this.renderer = renderer; this.lens = lens; this.base = Math.min(window.devicePixelRatio, 1.5);
    this.scale = Number(new URLSearchParams(location.search).get('quality') || 1); this.avg = 16; this.slow = 0; this.fast = 0;
    this.apply();
  }
  apply() { this.renderer.setPixelRatio(this.base * this.scale); this.lens.setSize(); }
  // call once a frame with the time since the last one, in seconds
  frame(dt) {
    const ms = dt * 1000;
    if (ms > 200) return;                                  // a pause (the tab was hidden), not slowness
    this.avg += (ms - this.avg) * 0.06;
    if (this.avg > 23) { this.slow += ms; this.fast = 0; } else if (this.avg < 11) { this.fast += ms; this.slow = 0; } else { this.slow = Math.max(0, this.slow - ms); this.fast = 0; }
    if (this.slow > 1000 && this.scale > 0.42) { this.scale = Math.max(0.42, this.scale * 0.8); this.slow = this.fast = 0; this.avg = 16; this.apply(); }
    else if (this.fast > 8000 && this.scale < 1) { this.scale = Math.min(1, this.scale * 1.15); this.slow = this.fast = 0; this.apply(); }
  }
}
