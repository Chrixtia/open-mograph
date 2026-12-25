import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {contrastRatio} from '@open-mograph/engine/storyboard';

export type StyleOptions = {style?: string; styleRef?: string};
type StarterColors = {background: string; ink: string; accent: string};

const inter = {family: 'Inter Variable', weight: 740};
const serif = {family: 'Instrument Serif', weight: 400};
const mono = {family: 'JetBrains Mono Variable', weight: 650};
const presets = {
  studio: {
    words: /\b(studio|cinematic|minimal(?:ist)?|sleek|polished|aatmanaj|linear|vercel)\b/,
    colors: {background: '#101118', ink: '#F8F9FF', accent: '#849FFF'},
    type: inter, layout: 'center', pace: 'normal', camera: 'push',
  },
  editorial: {
    words: /\b(editorial|magazine|paper|print|literary|newspaper|elegant)\b/,
    colors: {background: '#F6F0E3', ink: '#27241D', accent: '#B63319'},
    type: serif, layout: 'split', pace: 'calm', camera: 'fixed',
  },
  signal: {
    words: /\b(signal|acid|brutalist|pop|punchy|bold|kinetic|playful|neon)\b/,
    colors: {background: '#DFFF45', ink: '#181622', accent: '#5935C9'},
    type: {...inter, weight: 880}, layout: 'poster', pace: 'punchy', camera: 'push',
  },
  terminal: {
    words: /\b(terminal|developer|console|cli|code|hacker|technical)\b/,
    colors: {background: '#071C1A', ink: '#E3FFF6', accent: '#65F8BB'},
    type: mono, layout: 'split', pace: 'normal', camera: 'fixed',
  },
};

const defaults = {
  'repo-launch': presets.studio,
  'lyric-video': {
    colors: {ink: '#F9EEE3', background: '#171820', accent: '#FFBD96'},
    type: serif, layout: 'center', pace: 'normal', camera: 'fixed',
  },
  dataviz: {
    colors: {ink: '#142D29', background: '#F8F3E7', accent: '#B64626'},
    type: serif, layout: 'split', pace: 'normal', camera: 'fixed',
  },
  'poster-short': {
    colors: {ink: '#132A97', background: '#FFE48A', accent: '#173CD8'},
    type: {...inter, weight: 860}, layout: 'poster', pace: 'normal', camera: 'fixed',
  },
};

function imageColors(input: Buffer) {
  const png = input.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  if (!png && input.readUInt16BE(0) !== 0xffd8) throw Error('Expected a PNG or JPEG style reference.');
  const {stdout, status} = spawnSync('ffmpeg', [
    '-v', 'error', '-f', png ? 'png_pipe' : 'jpeg_pipe', '-i', 'pipe:0',
    '-frames:v', '1', '-vf', 'scale=64:64:flags=neighbor', '-pix_fmt', 'rgba', '-f', 'rawvideo', '-',
  ], {input, timeout: 10000});
  if (status !== 0 || stdout.length !== 64 * 64 * 4) throw Error('Cannot sample style image. Check FFmpeg and the file.');
  const bins = new Map<number, {hex: string; count: number}>();
  for (let i = 0; i < stdout.length; i += 4) {
    if (stdout[i + 3] < 192) continue;
    const key = stdout.readUIntBE(i, 3) & 0xf0f0f0;
    const bin = bins.get(key) ?? {hex: '#' + stdout.toString('hex', i, i + 3), count: 0};
    bin.count++;
    bins.set(key, bin);
  }
  const swatches = [...bins.values()].sort((a, b) => b.count - a.count);
  const background = swatches[0]?.hex;
  if (!background) throw Error('Style image has no opaque samples.');
  const ink = swatches.find(c => contrastRatio(background, c.hex) >= 4.5)?.hex ??
    (contrastRatio(background, '#000') >= 4.5 ? '#000000' : '#FFFFFF');
  const accent = swatches.find(c => contrastRatio(background, c.hex) >= 3 && contrastRatio(ink, c.hex) >= 1.4)?.hex ?? ink;
  return {background, ink, accent};
}

function object(value: unknown, name: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid style ' + name);
  return value as Record<string, unknown>;
}

function reference(file: string): Record<string, unknown> {
  const info = fs.statSync(file);
  if (!info.isFile() || info.size < 2 || info.size > 20 * 1024 * 1024) throw Error('Expected a style file up to 20 MiB.');
  const input = fs.readFileSync(file);
  if (!/\.json$/i.test(file)) return {colors: imageColors(input)};
  const ref = object(JSON.parse(input.toString()), 'reference');
  const colors = object(ref.colors, 'colors');
  if (!['ink', 'background', 'accent'].every(key => typeof colors[key] === 'string')) {
    throw Error('Style reference needs colors.background, ink and accent.');
  }
  return ref;
}

function describedColors(cues: string, base: StarterColors) {
  const colors = {...base};
  const named: Record<string, string> = {
    black: '#101014', white: '#FFFFFF', navy: '#0B1936', cream: '#FFF3D9', peach: '#FFB48F',
    mint: '#66EAC1', lilac: '#C5AEFF', lime: '#DFFF45', red: '#E63932', orange: '#FF7733',
    pink: '#FF8FC8', yellow: '#FFDF54', blue: '#315FFF', teal: '#08766A', purple: '#6536C7',
  };
  const swatch = (role: string) => {
    const value = cues.match(new RegExp('(#(?:[a-f0-9]{6})|[a-z]+)\\s+(?:' + role + ')\\b'))?.[1];
    if (value?.startsWith('#')) return value;
    return value && Object.hasOwn(named, value) ? named[value] : undefined;
  };
  const bg = swatch('background|field|backdrop');
  if (bg) colors.background = bg;
  else if (/\b(dark|midnight)\b/.test(cues)) colors.background = '#101118';
  else if (/\b(light|ivory|airy)\b/.test(cues)) colors.background = '#FAF8F2';
  const lightInk = contrastRatio(colors.background, '#fff') >= 4.5;
  colors.ink = swatch('ink|type|text|lettering') ??
    (contrastRatio(colors.background, colors.ink) >= 4.5 ? colors.ink : lightInk ? '#FFFFFF' : '#000000');
  colors.accent = swatch('accents?|highlight') ??
    (contrastRatio(colors.background, colors.accent) >= 3 ? colors.accent : colors.ink);
  return colors;
}

function choice(value: unknown, choices: readonly string[], fallback: string) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !choices.includes(value)) throw Error('Expected one of ' + choices.join(', '));
  return value;
}

export function resolveStarterStyle(template: keyof typeof defaults, {style, styleRef}: StyleOptions) {
  const description = style?.trim().toLowerCase().replace(/\s+/g, ' ') ?? '';
  const cues = description.replace(/\b(?:avoid|no|not|without)\b.*?(?=[,.;]|\b(?:but|instead|with)\b|$)/g, '');
  const fixed = /\b(fixed|locked|static camera|reduced motion)\b/.test(cues) ||
    /\b(?:avoid|no|without) (?:a )?(?:camera|zoom(?:s|ing)?|push(?:es|ing)?)\b/.test(description);
  const named = cues.split(/\W+/).find(word => Object.hasOwn(presets, word));
  const match = Object.entries(presets).find(([key, preset]) => named ? key === named : preset.words.test(cues));
  const inferred = match?.[0] ?? (template === 'repo-launch' ? 'studio' : 'default');
  const ref = styleRef ? reference(styleRef) : {};
  const preset = choice(ref.preset, ['default', ...Object.keys(presets)], inferred);
  const base = preset === 'default' ? defaults[template] : presets[preset as keyof typeof presets];
  const source: Record<string, unknown> = ref.colors === undefined
    ? describedColors(cues, base.colors) : object(ref.colors, 'colors');
  function color(key: string) {
    const value = source[key];
    if (typeof value !== 'string' || !/^#[a-f\d]{6}$/i.test(value)) throw Error('Expected #RRGGBB for ' + key);
    return value;
  }
  const colors = {background: color('background'), ink: color('ink'), accent: color('accent'), surface: '#FFFFFF'};
  if (contrastRatio(colors.ink, colors.background) < 4.5 || contrastRatio(colors.accent, colors.background) < 3) {
    throw Error('Style contrast needs 4.5:1 for ink and 3:1 for accent against the background.');
  }
  const typography = ref.type === undefined ? {} : object(ref.type, 'type');
  const motion = ref.motion === undefined ? {} : object(ref.motion, 'motion');
  const font = /\b(mono|monospace|monospaced|jetbrains)\b/.test(cues) ? mono
    : /\b(inter|sans|sans-serif)\b/.test(cues) ? inter : /\bserif\b/.test(cues) ? serif : base.type;
  const family = choice(typography.family, [inter.family, serif.family, mono.family], font.family);
  const weight = typography.weight ?? (family === font.family ? font.weight : family === serif.family ? 400 : 650);
  if (typeof weight !== 'number' || !Number.isInteger(weight) || weight < 100 ||
      weight > (family === mono.family ? 800 : 900) || (family === serif.family && weight !== 400)) {
    throw Error('Unsupported style weight for ' + family);
  }
  const layout = choice(ref.layout, ['split', 'center', 'poster'],
    /\bsplit\b/.test(cues) ? 'split' : /\bcent(?:er|re)(?:ed|d)?\b/.test(cues) ? 'center' : /\bposter\b/.test(cues) ? 'poster' : base.layout);
  const pace = choice(motion.pace, ['calm', 'normal', 'punchy'],
    /\b(calm|quiet|gentle|slow|restrained|reduced motion)\b/.test(cues) ? 'calm' : /\b(fast|punchy|snappy|energetic)\b/.test(cues) ? 'punchy' : base.pace);
  const preferredCamera = choice(motion.camera, ['fixed', 'push'],
    /\b(push|zoom)\b/.test(cues) ? 'push' : base.camera);
  const camera = fixed ? 'fixed' : preferredCamera;
  const treatment = ref.preset ? preset + ' (reference)' : match ? preset : preset + ' (template default)';
  const summary = [treatment, layout, family, pace, camera + ' camera', colors.background, colors.ink, colors.accent].join(', ');
  const tokens = {preset, colors, type: {family, weight}, layout, motion: {pace, camera}};
  return {tokens, summary, description: style?.trim(), reference: styleRef && path.basename(styleRef)};
}
