// Shared by both studies. The builder supplies board, tokens, cues and makeArtwork.
const {
  palette: {
    core: [ink, field, light],
    accent,
  },
  typography: type,
} = tokens;
const {width, height, fps, durationInFrames} = board;
const [origin, k1, k2, k3] = board.motion.keys;
const clamp = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const progress = (key, f) => smooth((f - key.frame + key.duration) / key.duration);
const mix = (a, b, t) => a + (b - a) * t;
const tau = Math.PI * 2,
  {sin, cos} = Math;
function shape(ctx, d, fill, stroke, line = 2) {
  const p = new Path2D(d);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(p);
  }
  if (stroke) {
    ctx.lineWidth = line;
    ctx.strokeStyle = stroke;
    ctx.stroke(p);
  }
}
function oval(ctx, x, y, rx, ry, c) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, tau);
  ctx.fillStyle = c;
  ctx.fill();
}
function surface(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
}
function setType(ctx, text, width, tracking = type.trackingEm) {
  const descriptor = (size) =>
    (type.style || 'normal') + ' ' + type.weight + ' ' + size + 'px "' + type.family + '"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = descriptor(100);
  ctx.letterSpacing = tracking * 100 + 'px';
  const px = (100 * width) / ctx.measureText(text).width;
  ctx.font = descriptor(px);
  ctx.letterSpacing = tracking * px + 'px';
  return px;
}
const get = (id) => document.getElementById(id);
const canvas = get('picture'),
  play = get('start'),
  mute = get('mute'),
  scrub = get('scrub'),
  download = get('download');
window.ready = (async () => {
  const faces = await document.fonts.load(
    (type.style || 'normal') + ' ' + type.weight + ' 100px "' + type.family + '"',
    board.title,
  );
  await document.fonts.ready;
  if (!faces.length) throw Error('Study font failed to load');
  const draw = makeArtwork();
  let recording = false;
  const stage = (window.stage = OpenMograph.createMotionStage({
    canvas,
    width,
    height,
    fps,
    durationInFrames,
    sfxCues: cues,
    renderFrame: draw,
    onFrame(f) {
      scrub.value = f;
      if (f === durationInFrames - 1 && !recording) {
        window.stage?.pause();
        play.textContent = 'Replay';
      }
    },
  }));
  stage.pause();
  let silent = false;
  play.onclick = () => {
    if (recording) return;
    stage.setMuted(silent);
    if (stage.getFrame() >= durationInFrames - 1) stage.setFrame(0);
    play.textContent = stage.toggle() ? 'Pause' : 'Play';
  };
  mute.onclick = () => {
    silent = !silent;
    stage.setMuted(silent);
    mute.textContent = silent ? 'Sound off' : 'Sound on';
  };
  scrub.oninput = () => {
    stage.pause();
    stage.setFrame(+scrub.value);
    play.textContent = 'Play';
  };
  download.onclick = async () => {
    get('message').textContent = '';
    recording = true;
    stage.pause();
    stage.setMuted(silent);
    for (const control of [play, mute, scrub, download]) control.disabled = true;
    download.textContent = 'Saving…';
    try {
      const blob = await stage.exportWebM();
      const a = document.createElement('a');
      a.download = board.scenes[0].id + '.webm';
      a.href = URL.createObjectURL(blob);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 15000);
    } catch (error) {
      get('message').textContent = 'This browser could not record WebM. Try a current Chromium browser.';
      console.error(error);
    } finally {
      recording = false;
      for (const control of [play, mute, scrub, download]) control.disabled = false;
      play.textContent = 'Replay';
      download.textContent = 'WebM';
    }
  };
  return true;
})();
