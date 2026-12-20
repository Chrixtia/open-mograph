const presets = {
  '1:1': [1080, 1080], '16:9': [1920, 1080], '9:16': [1080, 1920],
  '4:5': [1080, 1350], '5:4': [1350, 1080], '4:3': [1440, 1080], '3:4': [1080, 1440],
};

const gcd = (a, b) => b ? gcd(b, a % b) : a;
function canvas(width, height) {
  const factor = gcd(width, height);
  return {width, height, ratio: width / factor + ':' + height / factor};
}

function proportional(w, h, scale) {
  // Keep an exact ratio, with even dimensions for ordinary video codecs.
  const {ratio} = canvas(Math.round(w * 1000), Math.round(h * 1000));
  const [x, y] = ratio.split(':').map(Number);
  if (!scale && presets[ratio]) return canvas(...presets[ratio]);
  const multiple = Math.max(2, Math.round((scale || 1080) / Math.min(x, y) / 2) * 2);
  return canvas(x * multiple, y * multiple);
}

export function parseCanvas(text, {ask, sources, notices}) {
  const verticalPlatform = /\b(tik\s?tok|reels?|youtube shorts?|shorts|instagram stor(?:y|ies)|ig stor(?:y|ies))\b/.test(text);
  const widePlatform = !verticalPlatform && /\b(youtube|widescreen video|presentation deck)\b/.test(text);
  const launch = /\b(repo[- ]launch|github launch|repository launch|saas launch)\b/.test(text) ||
    (/\b(github|repo|repository)\b/.test(text) && /\b(launch|trailer)\b/.test(text));
  const scale = /\b(4k|uhd|2160p)\b/.test(text) ? 2160 : /\b720p\b/.test(text) ? 720 : undefined;
  const output = /\b(?:final output|deliver|export|render|output canvas)\s+(?:(?:as|in|at|to)\s+)?\d+\s*[:x]\s*\d+\b/.exec(text)
    ?? /\b(?:on|inside|within)\s+(?:a\s+)?\d+\s*[:x]\s*\d+\s+(?:canvas|master|output|frame)\b/.exec(text);
  if (output && !/\b(?:versions|cutdowns?|also|both)\b/.test(text)) {
    text = text.slice(output.index);
  }
  text = text.replace(/\b\d{1,2}:[0-5]\d:[0-5]\d\b/g, ' ');
  const explicit = [];
  const add = (value, pixels = false) => {
    const index = explicit.findIndex(c => c.value.ratio === value.ratio);
    if (index < 0 || (pixels && explicit[index].pixels && explicit[index].value.width !== value.width)) {
      explicit.push({value, pixels});
    } else if (pixels) explicit[index] = {value, pixels};
  };

  for (const m of text.matchAll(/\b(\d+(?:\.\d+)?)\s*(x|:|by)\s*(\d+(?:\.\d+)?)\b/g)) {
    const w = Number(m[1]), h = Number(m[3]);
    // Leading-zero clocks and conventional minute:second timings belong to time.mjs.
    if (m[2] === ':' && (/^0\d/.test(m[1]) || /^0\d/.test(m[3]) || w === 0 || (w <= 5 && h >= 10))) continue;
    if (!w || !h || !Number.isSafeInteger(Math.round(w * 1000)) || !Number.isSafeInteger(Math.round(h * 1000)) || Math.min(w, h) < 0.001) {
      ask('canvas', 'What positive dimensions or aspect ratio should the output use?');
      continue;
    }
    const pixels = m[2] !== ':' && (w >= 100 || h >= 100);
    if (pixels && (!Number.isSafeInteger(w) || !Number.isSafeInteger(h))) {
      ask('canvas', 'What whole-pixel dimensions should the output use?');
      continue;
    }
    add(pixels ? canvas(w, h) : proportional(w, h, scale), pixels);
  }

  if (/\b(?:moving|natural|mountain|painted) landscape\b/.test(text)) text = text.replace(/\blandscape\b/, 'scenery');
  const square = /\bsquare\b(?!\s+(?:logo|object|tiles?|shape|icon|button|mark|card|grid))/.test(text);
  const vertical = /\b(vertical|portrait)\b(?!\s+(?:text|type|line|column|photo|camera|pan|wipe|stack|axis|phone|object))/.test(text);
  const landscape = /\b(landscape|horizontal|widescreen|wide)\b(?!\s+(?:shot|angle|lens|text|line|camera|pan|wipe|axis|scroll|photo))/.test(text);
  const versions = /\b(versions?|variants|cutdowns?|both|also|plus|resizes?)\b|\band\s+(?:a\s+)?(?:\d+\s*[:x]|square|vertical|landscape)/.test(text);
  if (square) add(proportional(1, 1, scale));
  if (vertical && !explicit.some(c => c.value.width < c.value.height)) add(proportional(9, 16, scale));
  if (landscape && !explicit.some(c => c.value.width > c.value.height)) add(proportional(16, 9, scale));

  if (explicit.length > 1 && (!versions || /(?:\d|square|portrait|landscape|vertical)\s+or\s+(?:\d|square|portrait|landscape|vertical)/.test(text))) {
    ask('canvas', 'Which canvas should I use, or do you want separate versions for ' +
      explicit.map(c => c.value.ratio).join(' and ') + '?');
  }
  if (!explicit.length) {
    const wide = widePlatform || ((launch || scale === 2160) && !verticalPlatform);
    if (!launch && scale === 2160 && !widePlatform && !verticalPlatform) {
      notices.push('Assuming 16:9 UHD for 4K without another aspect or platform.');
    }
    sources.canvas = verticalPlatform || widePlatform ? 'platform' : launch ? 'template' : 'default';
    add(verticalPlatform ? proportional(9, 16, scale) : wide ? proportional(16, 9, scale) : proportional(1, 1, scale));
    if (verticalPlatform && /\byoutube\b(?! shorts?\b)/.test(text)) {
      if (/\bor\b/.test(text)) ask('canvas', 'Do you need the wide YouTube cut, a vertical social version or both?');
      else add(proportional(16, 9, scale));
    }
  } else {
    sources.canvas = 'explicit';
    if (verticalPlatform && explicit.every(c => c.value.ratio !== '9:16')) {
      notices.push('Keep the explicit canvas and check mobile framing before export.');
    }
  }
  for (const {value: {width, height}} of explicit) {
    if (Math.min(width, height) < 320) ask('canvas', 'The storyboard requires at least 320 pixels on each side. Which master size should I scale down?');
    if (width % 2 || height % 2) notices.push('Check codec support before encoding odd pixel dimensions.');
  }
  return explicit.map(c => c.value);
}
