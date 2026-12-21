// Printed paper is kept in sheet coordinates. Each visible half is an
// orthographic projection of one hinged panel, including its reverse face.
function makeArtwork() {
  const W = k3.w,
    H = k3.h,
    Q = W / 4,
    B = origin.h,
    F = H - B;
  const stock = surface(W, H),
    cover = surface(2 * Q, B),
    tab = surface(2 * Q, F);
  const paper = '#ffd48b',
    crust = '#a4281c';
  let seed = 586;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function tooth(ctx, w, h) {
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, 0);
    for (let x = 0; x < w; x += 14) {
      ctx.lineTo(x + 7, 7);
      ctx.lineTo(x + 14, 0);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.clip();
  }
  function fibres(ctx, w, h) {
    for (let n = 0; n < (w * h) / 110; n++) {
      ctx.fillStyle = n % 2 ? '#a7581e20' : '#fff6cd65';
      ctx.fillRect(rand() * w, rand() * h, rand() * 2 + 0.25, rand() * 0.9 + 0.45);
    }
  }
  // Original two-color baker's stamp.
  function stamp(ctx, x, y, z) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(z, z);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let j = -5; j <= 5; j++) {
      ctx.save();
      ctx.rotate(0.254 * j);
      shape(ctx, 'M0 -139V-' + (j % 2 === 0 ? 187 : 166), null, ink, 9);
      ctx.restore();
    }
    const loaf =
      'M-141 38C-150 10 -131 -49 -79 -75C-44 -93 6 -100 52 -86C118 -67 151 -6 141 38Q137 60 100 67Q0 87 -100 67Q-137 60 -141 38Z';
    shape(ctx, loaf, ink);
    for (let i = -1; i <= 1; i++) {
      ctx.save();
      ctx.translate(i * 65, Math.abs(i) * 10);
      ctx.rotate(i * 0.12);
      shape(ctx, 'M6 -71Q-40 -35 -30 22Q-21 -8 18 -48Q44 -76 6 -71Z', field);
      ctx.restore();
    }
    shape(ctx, 'M-111 42Q0 65 111 42', null, paper, 7);
    for (const d of [-1, 1]) {
      ctx.save();
      ctx.scale(d, 1);
      shape(ctx, 'M-12 123Q60 113 137 95', null, ink, 6);
      for (let j = 0; j < 4; j++) {
        ctx.save();
        ctx.translate(17 + j * 31, 119 - j * 5);
        shape(ctx, 'M0 0Q-21 -6 -22 -29Q-1 -23 0 0M7 0Q7 22 -16 29Q-18 11 7 0', ink);
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  tooth(stock, W, H);
  stock.fillStyle = field;
  stock.fillRect(0, 0, W, H);
  for (let j = 0; j < 2; j++) {
    stock.strokeStyle = ink;
    stock.lineWidth = j ? 2 : 6;
    const p = 33 + j * 12;
    stock.beginPath();
    stock.roundRect(p, p + 6, W - 2 * p, H - 2 * p - 6, 60 - j * 8);
    stock.stroke();
  }
  stamp(stock, W / 2, 163, 0.55);
  for (const d of [-1, 1]) {
    stock.save();
    stock.translate(W / 2, 158);
    stock.scale(d, 1);
    shape(stock, 'M135 0Q244 -12 345 -8Q240 -3 135 0M135 7Q244 13 324 12Q240 24 135 7', ink);
    stock.restore();
  }
  const [first, ...rest] = board.title.split(' ');
  stock.save();
  stock.translate(W / 2, 420);
  stock.rotate(-0.046);
  stock.fillStyle = ink;
  setType(stock, first, 684);
  stock.fillText(first, -3, 6);
  setType(stock, rest.join(' '), 618);
  stock.fillText(rest.join(' '), -4, 220);
  shape(stock, 'M-244 255Q-34 202 274 243Q318 250 296 266Q268 276 234 268Q44 238 -244 255Z', accent);
  stock.restore();
  for (const x of [Q, Q * 3]) {
    let g = stock.createLinearGradient(x - 25, 0, x + 18, 0);
    g.addColorStop(0, '#ba551100');
    g.addColorStop(0.57, '#ba551123');
    g.addColorStop(0.58, '#fffacf48');
    g.addColorStop(1, '#fffacf00');
    stock.fillStyle = g;
    stock.fillRect(x - 25, 0, 43, H);
  }
  fibres(stock, W, H);
  tooth(cover, Q * 2, B);
  cover.fillStyle = paper;
  cover.fillRect(0, 0, Q * 2, B);
  for (const d of [1, -1]) {
    cover.save();
    cover.translate(Q, 0);
    cover.scale(d, 1);
    shape(cover, 'M224 0L173 50V597L224 656Z', light);
    shape(cover, 'M199 25V620', null, '#cf7725', 2);
    shape(cover, 'M0 54H172M0 60H172', null, ink, 3);
    shape(cover, 'M0 51H174L224 0', null, '#da953c', 3);
    cover.restore();
  }
  stamp(cover, Q, 300, 0.97);
  fibres(cover, Q * 2, B);
  tab.fillStyle = '#ffc26e';
  tab.fillRect(0, 0, Q * 2, F);
  shape(tab, 'M0 0H448L369 71H79Z', '#ffd990', crust, 1.5);
  shape(tab, 'M0 142L79 71H369L448 142Z', '#ed9d48', crust, 1.5);
  shape(tab, 'M0 0L79 71L0 142M448 0L369 71L448 142', '#f8b45a');
  shape(tab, 'M224 39L235 60L259 71L235 82L224 103L213 82L189 71L213 60Z', ink);
  fibres(tab, Q * 2, F);
  function shade(ctx, x, y, w, h, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#5a160d';
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
  return (ctx, f) => {
    const flat = progress(k1, f),
      left = progress(k2, f),
      right = progress(k3, f);
    const open = (left + right) * 0.5,
      z = 1.19 - 0.18 * open + 0.016 * sin(tau * (0.2 + f / 510));
    const travel = clamp(f / durationInFrames),
      twist = -0.13 + 0.185 * flat - 0.11 * open + 0.035 * sin(travel * tau);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 1080, 1080);
    ctx.save();
    ctx.translate(550 + 16 * travel, 536 - 27 * travel);
    ctx.rotate(0.29);
    ctx.fillStyle = '#ffc67039';
    for (let j = -9; j <= 9; j++) {
      ctx.fillRect(118 * j, -1000, 59, 2000);
      ctx.fillRect(-1000, 118 * j, 2000, 59);
    }
    ctx.restore();
    ctx.translate(540 + (left - right) * 92, 540 + 8 * sin(f / 75));
    ctx.scale(z, z);
    ctx.rotate(twist);
    ctx.translate(-W / 2, -(B + flat * F) / 2);
    const bottom = -Math.cos(flat * Math.PI),
      height = B + Math.max(0, bottom) * F;
    const extent = [left, right].map((p) => Math.max(0, -Math.cos(p * Math.PI)) * Q);
    ctx.save();
    ctx.translate(-12, 30);
    ctx.shadowColor = '#601b1777';
    ctx.shadowBlur = 35;
    shade(ctx, Q - extent[0], 0, 2 * Q + extent[0] + extent[1], height, 0.48);
    ctx.restore();
    // Inner print and the bottom flap.
    ctx.drawImage(stock.canvas, Q, 0, Q * 2, B, Q, 0, Q * 2, B);
    ctx.save();
    ctx.translate(Q, B);
    ctx.transform(1, 0, -Math.sin(flat * Math.PI) * 0.17, Math.abs(bottom), 0, Math.min(0, bottom) * F);
    if (bottom < 0) {
      ctx.drawImage(tab.canvas, 0, 0);
      shade(ctx, 0, -5, 2 * Q, 5, 0.19);
    } else ctx.drawImage(stock.canvas, Q, B, Q * 2, F, 0, 0, Q * 2, F);
    shade(ctx, 0, 0, Q * 2, F, 0.17 * sin(flat * Math.PI));
    ctx.restore();
    for (const d of [-1, 1]) {
      const phase = d < 0 ? left : right,
        cosine = -cos(phase * Math.PI),
        hinge = d < 0 ? Q : 3 * Q;
      const lift = sin(phase * Math.PI),
        out = cosine > 0;
      if (!out)
        shade(ctx, Math.min(hinge, hinge + d * cosine * Q) - 2, 4, Math.abs(cosine) * Q + 4, B, 0.32 * lift);
      ctx.save();
      ctx.translate(hinge, 0);
      // The back of the paper faces the camera after the turn.
      ctx.transform(Math.max(0.0001, Math.abs(cosine)), (out ? -1 : 1) * d * lift * 0.22, 0, 1, 0, 0);
      if (out) ctx.drawImage(stock.canvas, d < 0 ? 0 : 3 * Q, 0, Q, H, d < 0 ? -Q : 0, 0, Q, H);
      else {
        const x = d < 0 ? 0 : -Q;
        ctx.drawImage(cover.canvas, d < 0 ? 0 : Q, 0, Q, B, x, 0, Q, B);
        if (flat > 0) {
          ctx.fillStyle = paper;
          ctx.fillRect(x, B, Q, Math.max(0, bottom) * F);
          if (bottom > 0) {
            ctx.fillStyle = light;
            ctx.fillRect(x, B, Q, 3);
          }
        }
        ctx.fillStyle = '#933c1326';
        ctx.fillRect(d < 0 ? Q - 2 : -Q, 0, 2, height);
      }
      shade(ctx, (out ? d : -d) < 0 ? -Q : 0, 0, Q, height, lift * (d > 0 ? 0.32 : 0.19));
      ctx.restore();
    }
    if (bottom < 0) {
      ctx.save();
      ctx.translate(Q, B + bottom * F);
      ctx.scale(1, -bottom);
      ctx.shadowColor = '#68170645';
      ctx.shadowBlur = 9;
      ctx.shadowOffsetY = -4;
      ctx.drawImage(tab.canvas, 0, 0);
      shade(ctx, 0, 0, 2 * Q, F, 0.2 * sin(flat * Math.PI));
      ctx.restore();
    }
  };
}
