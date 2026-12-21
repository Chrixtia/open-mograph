function makeArtwork() {
  const scene = surface(1080, 1080),
    sky = '#072733',
    teal = '#09616a',
    night = '#09202d',
    cream = '#ffe59e';
  const drift = surface(1080, 430),
    mark = surface(990, 420);
  const waterLine = 328;
  const g = scene.createLinearGradient(0, 0, 0, waterLine);
  g.addColorStop(0, night);
  g.addColorStop(1, '#19656e');
  scene.fillStyle = g;
  scene.fillRect(0, 0, 1080, waterLine + 2);
  let seed = 325;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const lamp = (x) => 107 + 100 * Math.sin(((x + 35) * Math.PI) / 1150);
  const lights = Array.from({length: 12}, (_, i) => i * 99 - 4);
  for (let j = 0; j < 133; j++) {
    const x = rnd() * 1080,
      y = rnd() * 240,
      a = 0.5 + rnd() * 1.6;
    oval(scene, x, y, a, a, '#dcfff590');
  }
  function sparkle(c, x, y, r, col) {
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    shape(c, 'M0 -1Q.12 -.11 .8 0Q.14 .07 0 1Q-.14 .12 -.8 0Q-.14 -.12 0 -1', col);
    c.restore();
  }
  for (let layer = 0; layer < 2; layer++) {
    for (let x = -22; x < 1140; x += 22 + rnd() * 22) {
      const h = 26 + 12 * rnd() + Math.pow(Math.abs(x - 520) / 420, 2) * (46 + rnd() * 32);
      const r = 18 + rnd() * 26;
      oval(scene, x, 307 - h * 0.4, r, h * 0.7, layer ? '#07333b' : '#12505a');
    }
  }
  scene.fillStyle = '#012331';
  scene.fillRect(0, 290, 1080, 38);
  scene.fillStyle = '#63d8bc';
  scene.fillRect(0, 292, 1080, 5);
  scene.fillStyle = teal;
  scene.fillRect(0, 303, 1080, 16);
  for (let i = 0; i < 22; i++) {
    scene.fillStyle = sky;
    scene.fillRect(52 * i, 301, 3, 20);
  }
  for (const x of [74, 956]) {
    for (let i = 0; i < 2; i++) {
      const p = x + i * 43;
      shape(scene, 'M' + p + ' 330v-68q0 -32 22 -32t22 28v32', null, sky, 12);
      shape(scene, 'M' + p + ' 330v-68q0 -32 22 -32t22 28v32', null, '#78cabe', 6);
    }
  }
  const deep = scene.createLinearGradient(0, waterLine, 0, 1080);
  deep.addColorStop(0, '#0c7076');
  deep.addColorStop(0.16, field);
  deep.addColorStop(0.52, field);
  deep.addColorStop(1, '#065969');
  scene.fillStyle = deep;
  scene.fillRect(0, waterLine, 1080, 1080 - waterLine);
  // Perspective radiating from the far side of the pool.
  for (let j = -9; j <= 9; j++)
    shape(scene, 'M' + (540 + j * 54) + ' 329L' + (540 + j * 338) + ' 1080', null, '#001b262a', 4);
  for (let j = 0; j < 13; j++) {
    scene.fillStyle = '#001b2621';
    scene.fillRect(0, waterLine + 10 * (Math.pow(1.45, j) - 1), 1080, 2 + j * 0.27);
  }
  const paths = Array.from({length: 280}, () => ({
    x: rnd() * 1200 - 60,
    d: rnd(),
    len: rnd() * 100 + 20,
    t: rnd() * tau,
  }));
  const bubbles = Array.from({length: 46}, () => ({
    ang: rnd() * tau,
    f: rnd(),
    r: 2 + rnd() * 7,
    v: 0.45 + rnd() * 0.6,
  }));
  mark.fillStyle = ink;
  setType(mark, board.title, 800);
  mark.fillText(board.title, 473, 360);
  const sub = 'COMMUNITY NIGHT SWIM';
  setType(drift, sub, 563, 0.16);
  drift.fillStyle = cream;
  drift.fillText(sub, 540, 86);
  function float(ctx, x, y, rad, angle, hot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(rad, rad);
    oval(ctx, 0, 0.42, 1.1, 0.48, '#00192488');
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, tau);
    ctx.clip();
    ctx.fillStyle = hot ? accent : ink;
    ctx.fillRect(-1, -1, 2, 2);
    shape(ctx, 'M-.96 -.22Q-.16 .4 1 -.27L1 .23Q.06 .89 -1 .19Z', hot ? ink : '#27adac');
    shape(ctx, 'M-.96 -.29Q-.16 .33 1 -.34M-.98 .29Q.08 .95 1 .32', null, hot ? ink : teal, 0.032);
    shape(ctx, 'M-1 -.45C-.7 .76 .44 1.16 1 -.6L1 1H-1Z', '#3313253d');
    oval(ctx, -0.32, -0.53, 0.26, 0.135, '#ffffffab');
    ctx.restore();
  }
  return (ctx, f) => {
    const t = f / 60,
      reveal = progress(k3, f),
      ready = smooth((f - 88) / 49);
    const current = 7 * sin(2.45 * t) + 1.7 * cos(4.7 * t),
      driftX = 4.5 * cos(2.45 * t),
      tilt = -0.068 + 0.007 * sin(2.45 * t + 0.9);
    ctx.drawImage(scene.canvas, 0, 0);
    for (const [x, y, r] of [
      [197, 52, 17],
      [706, 94, 13],
      [877, 68, 22],
      [364, 104, 9],
      [615, 48, 6],
      [291, 223, 11],
    ]) {
      sparkle(ctx, x, y, r * (1 + 0.28 * sin(x + t * 3)), ink);
    }
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#051c26';
    ctx.beginPath();
    for (let x = -5; x < 1090; x += 4) ctx.lineTo(x, lamp(x) + sin(x / 180 + t) * 2);
    ctx.stroke();
    for (const [i, x] of lights.entries()) {
      const y = lamp(x) + sin(x / 180 + t) * 2;
      ctx.fillStyle = night;
      ctx.fillRect(x - 6, y, 12, 18);
      const col = i % 3 === 0 ? accent : cream;
      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = 19;
      oval(ctx, x, y + 24, 12, 14, col);
      ctx.restore();
      oval(ctx, x - 3, y + 20, 3.4, 4.5, ink);
      for (let j = 0; j < 8; j++) {
        const d = (j + 0.45) / 8;
        ctx.globalAlpha = (0.8 - 0.72 * d) * (1 - 0.93 * ready * smooth((d - 0.32) * 3));
        oval(
          ctx,
          x + sin(i * 5 + j * 6 + t * 2) * 16 * d,
          331 + 110 * d * d + 2 * sin(j + t * 2),
          22 - 11 * d,
          1.5 + sin(x + t + j) * 0.6,
          col,
        );
      }
      ctx.globalAlpha = 1;
    }
    for (const {x, d, len, t: p} of paths) {
      const v = p + t * 1.52,
        xx = x + 18 * sin(v),
        yy = waterLine + 767 * d * d + (3 + d * 4) * cos(v);
      const span = len * (0.5 + d * 0.65);
      ctx.save();
      ctx.translate(xx, yy);
      ctx.globalAlpha = (0.26 + 0.21 * cos(p + t)) * (d < 0.23 || d > 0.86 ? 1 : 1 - 0.88 * ready);
      ctx.scale(span, Math.max(1.4, 8 * d * d));
      shape(ctx, 'M-.5 0Q-.36 -.92 -.15 -.41T.5 -.35Q.31 .42 .07 .3T-.5 0', light);
      ctx.restore();
    }
    // Submerged lettering refracts through the surface before rising above it.
    const submerged = 1 - smooth((f - 108) / 53);
    if (submerged > 0) {
      ctx.save();
      ctx.globalAlpha = submerged * (0.16 + 0.16 * smooth(f / 115));
      for (let y = 55; y < 365; y += 7) {
        ctx.drawImage(
          mark.canvas,
          0,
          y,
          990,
          7,
          51 + (12 + submerged * 28) * sin(y * 0.094 + t * 4) + 16 * cos(y * 0.026 - t * 4),
          544 + y * 0.66 + 27 * sin(t * 1.4),
          990,
          4.68,
        );
      }
      ctx.restore();
    }
    for (const d of [-1, 1]) {
      ctx.save();
      ctx.translate(540, 0);
      ctx.scale(d, 1);
      for (let j = 0; j < 12; j++) {
        const phase = (j / 12 + t * 0.042) % 1;
        const off = phase * phase;
        const x = 195 + 122 * off + 35 * Math.sin(2 * t + j * 8);
        ctx.globalAlpha = (0.25 + 0.2 * sin(t * 2 + j * 7)) * Math.sin(Math.PI * phase);
        oval(ctx, x, 887 + 242 * off, 45 + 33 * off, 1 + off * 4, j % 3 === 0 ? cream : light);
      }
      ctx.restore();
    }
    const baseline = 751 + 14 * (1 - reveal) + current;
    // Air and water share the title's outline. Ripples displace only the reflection.
    const lift = smooth((f - 94) / 95),
      rise = 383 * (1 - lift) - 18 * Math.sin(lift * Math.PI);
    ctx.save();
    ctx.translate(540 + driftX, baseline);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.rect(-540, -435, 1080, 447);
    ctx.clip();
    ctx.globalAlpha = smooth((f - 143) / 55);
    ctx.drawImage(drift.canvas, -538, -394);
    ctx.globalAlpha = 1;
    ctx.drawImage(mark.canvas, -490, -360 + rise);
    ctx.restore();
    if (lift > 0) {
      for (let j = 0; j < 158; j += 5) {
        ctx.save();
        ctx.globalAlpha = 0.32 * (1 - j / 161);
        ctx.translate(541 + driftX, baseline + 24);
        ctx.rotate(tilt);
        ctx.drawImage(
          mark.canvas,
          0,
          Math.max(0, 360 - rise - 1.9 * j),
          990,
          7,
          -490 + sin(j * 0.19 + t * 4) * (7 + j * 0.19),
          j,
          990,
          3.9,
        );
        ctx.restore();
      }
    }
    for (const d of [-1, 1]) {
      const k = d < 0 ? k1 : k2,
        u = progress(k, f),
        age = (f - k.frame) / fps;
      const bx = 540 + d * (87 + 420 * u),
        by =
          596 +
          72 * u +
          cos(4 * t + d) * 7 -
          94 * sin(Math.PI * u) +
          (age >= 0 ? Math.sin(age * 12) * 32 * Math.exp(-3.8 * age) : 0);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + d * (219 - 338 * u), 1170);
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#1b282d';
      ctx.stroke();
      for (let j = 0; j < 10; j++) {
        const z = (Math.pow(1.088, j) - 1) * 0.9;
        const x = bx + d * (189 - 295 * u) * z,
          y = by + (1130 - by) * z;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(d * (-0.4 + 0.57 * u) + sin(t * 3 + j) * 0.035);
        const w = 52 + 32 * z,
          h = 31 + 23 * z;
        ctx.fillStyle = j % 4 < 2 ? accent : ink;
        ctx.beginPath();
        ctx.roundRect(-w / 2, 0, w, h, 9);
        ctx.fill();
        ctx.fillStyle = '#03162b41';
        ctx.fillRect(-w / 2, h * 0.66, w, h * 0.3);
        ctx.fillStyle = '#ffffed80';
        ctx.fillRect(-w * 0.39, 4, w * 0.66, 3);
        ctx.restore();
      }
      const radius = 87 - u * 27;
      float(ctx, bx, by, radius, d * (0.18 + 0.44 * u + 0.13 * sin(t * 3)), true);
      for (let n = 0; n < 4; n++) {
        const v = (t * 0.45 + n / 4) % 1;
        ctx.beginPath();
        ctx.ellipse(bx, by + radius * 0.63, radius * (0.85 + v * 2), 10 + 32 * v, 0, -0.35, Math.PI * 1.2);
        ctx.globalAlpha = (1 - v) * (0.72 - 0.64 * ready);
        ctx.strokeStyle = light;
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (age >= 0 && age < 1.25) {
        const u = age / 1.25;
        ctx.strokeStyle = '#97fceb';
        ctx.lineWidth = 8 * (1 - u);
        ctx.globalAlpha = 1 - u;
        ctx.beginPath();
        ctx.ellipse(bx, by + radius * 0.57, 68 + 440 * Math.sqrt(u), 9 + 66 * Math.sqrt(u), 0, 0, tau);
        ctx.stroke();
        for (const {ang, f: p, r, v} of bubbles) {
          const s = age / v;
          if (s < 1)
            oval(
              ctx,
              bx - d * (18 + p * 283) * s + 50 * cos(ang),
              by + 12 - 760 * s * (1 - s) * v + 34 * sin(ang),
              r * (1 - s),
              1.75 * r * (1 - s),
              p > 0.5 ? ink : light,
            );
        }
      }
      ctx.restore();
    }
    // Wide wake from the rising title, receding to the outer edges.
    if (f > 118) {
      const u = clamp((f - 118) / 124),
        v = Math.pow(1 - u, 2);
      for (const d of [-1, 1])
        for (let n = 0; n < 5; n++) {
          oval(
            ctx,
            540 + d * (1 - v) * (300 + 52 * n),
            baseline + 27 + d * -21 + 12 * n + 4 * sin(3 * t + n),
            48 + 130 * v,
            Math.max(0.5, 5 - 4 * u),
            n % 2 ? '#57bdb7' : '#1f9091',
          );
        }
    }
  };
}
