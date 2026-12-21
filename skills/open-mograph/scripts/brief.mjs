// A local first pass for English briefs. Never renders or fetches references.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {lookup, routes, tags} from './lookup.mjs';
import {parseCanvas} from './brief/canvas.mjs';
import {normalize, aesthetics, colors, motions, excludedTags} from './brief/normalize.mjs';
import {parseTime} from './brief/time.mjs';

const phrases = text => ' ' + text.replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
const unique = items => [...new Set(items)];
const outputPatterns = {
  mp4: /\b(?:mp4|h\.?264)\b/,
  gif: /\bgifs?\b/,
  html: /\b(?:html5?|web canvas|single[- ]file canvas|interactive canvas|browser animation|zero[- ]install|web page)\b/,
  webm: /\bwebm\b/,
  remotion: /\b(?:remotion|editable (?:project|source)|source code)\b/,
  storyboard: /\bstoryboard\b/,
  'png-sequence': /\bpng (?:sequence|frames)\b/,
  mov: /\b(?:mov|prores)\b/,
  aep: /\b(?:aep|after effects project)\b/,
  lottie: /\blottie\b/,
  svg: /\b(?:animated svg|svg animation|export (?:an )?svg|svg file|svg or)\b/,
};

function delivery(text, {ask, notices, sources}, avoid, gifRates) {
  const outputs = Object.entries(outputPatterns).filter(([, re]) => re.test(text)).map(([id]) => id);
  if (outputs.length === 1 && outputs[0] === 'gif' && !avoid.includes('mp4') &&
      /\bmaster\b/.test(text) && /\b(?:plus|alongside|and|also)\b/.test(text)) {
    outputs.unshift('mp4');
    notices.push('Proposing an MP4 master alongside the GIF preview.');
  }
  if (outputs.length === 1 && outputs.includes('remotion') && !avoid.includes('mp4') &&
      /\b(?:plus|and|also|with)\s+(?:the |an? )?(?:editable|remotion|source)\b/.test(text)) {
    outputs.unshift('mp4');
    notices.push('Proposing an MP4 alongside the requested editable project.');
  }
  const alpha = /\b(?:transparent(?! (?:glass|object|bottle|card|overlay|layer|window|panel))|transparency|alpha channel|with alpha|export alpha|alpha version)\b/.test(text);
  const silent = avoid.includes('audio') || avoid.includes('sound') ||
    /\b(?:silent|mute|audio muted|muted audio|muted sound)\b/.test(text);
  const voice = /\b(?:voice[- ]?over|narration|vocals?)\b/.test(text);
  const audio = silent ? 'silent' : voice ? 'voice'
    : /\b(?:sound|audio|music|song|sfx|foley|track|soundtrack)\b/.test(text) ? 'requested' : 'unspecified';
  if (silent && outputs.length < 2 && (voice || /\b(?:with|include|add|use)\s+(?:a |the )?(?:music|audio|song|sfx|soundtrack|foley)\b/.test(text))) {
    ask('audio', 'Should the final export be silent or include the requested audio?');
  }
  sources.outputs = outputs.length ? 'explicit' : 'default';
  if (!outputs.length) outputs.push(alpha ? 'png-sequence' : 'mp4');
  if (outputs.some(o => ['mov', 'svg', 'lottie', 'aep', 'png-sequence'].includes(o))) {
    ask('format', 'This workflow needs a separate export path for ' + outputs.join(' + ') + '. Which external tool or supported fallback is acceptable?');
  } else if (alpha && outputs.includes('mp4')) {
    ask('format', 'A standard H.264 MP4 cannot preserve alpha. Do you need an alpha-capable master or a solid background?');
  } else if (outputs.length === 1 && outputs[0] === 'gif' && ['requested', 'voice'].includes(audio)) {
    ask('format', 'GIF is silent. Would you like a video with sound, a silent GIF or both?');
  } else if (outputs.length > 1 && /\b(?:mp4|webm|gif|html|remotion|storyboard)\s+or\s+(?:a |an )?(?:mp4|webm|gif|html|remotion|storyboard)\b/.test(text)) {
    ask('format', 'Which requested format should be delivered, or do you need all of them?');
  }
  if (alpha && outputs.some(format => ['gif', 'webm'].includes(format))) {
    notices.push('Confirm the target codec and player support the required transparency before rendering.');
  }
  if (outputs.includes('html') && outputs.includes('mp4')) notices.push('Plan a separate MP4 render. The browser capture path exports WebM.');
  if (gifRates.length > 1 || gifRates[0] === 0) ask('fps', 'Which positive rate should the preview GIF use?');
  return {outputs, alpha, audio, gifFps: gifRates[0] ?? null};
}

function route(text, vertical, {ask, sources, notices}, avoid) {
  const words = phrases(text);
  const matches = routes.map(({styleId, signals}) => {
    const hits = signals.filter(s => words.includes(' ' + s + ' '));
    return {id: styleId.slice(0, 2), weight: hits.reduce((n, h) => n + h.split(' ').length, 0)};
  }).filter(r => r.weight).sort((a, b) => b.weight - a.weight).map(r => r.id);
  const named = /\b(?:style|blueprint)\s*#?(0[1-9]|1[0-4])\b/.exec(text)?.[1];
  const loop = matches.includes('11') || named === '11';
  const lyricUI = /\blyric[s]?\b/.test(text) && /\b(?:apps?|chat|screen|notifications?|search|calendar|ui|messages?)\b/.test(text);
  const fallback = /\b(?:app|ui|interface|icon|screen|loader|loading)\b/.test(words) ? '01'
    : /\b(?:typography|text|words|titles|headline|lettering|captions)\b/.test(words) ? '02'
    : /\b(?:ad|advertisement|product|commercial|packaging)\b/.test(words) ? '03'
    : /\b(?:poster|abstract shapes?)\b/.test(words) ? '04'
    : /\b(?:repo|startup|software|cli)\b/.test(words) ? '06'
    : /\b(?:sting|badge|emblem|mark)\b/.test(words) ? '10' : null;
  const priority = [
    named, lyricUI && '09',
    ...['09', '12', '13', '14', '05', '06'].filter(id => matches.includes(id)),
    ...matches.filter(id => !['07', '11'].includes(id)),
    !matches.some(id => !['07', '11'].includes(id)) && fallback, loop && '11', (vertical || matches.includes('07')) && '07',
  ].filter(Boolean);
  const primary = priority[0] ?? null;
  const companion = unique([vertical && '07', loop && '11', ...priority]).find(id => id && id !== primary) ?? null;
  sources.style = named ? 'explicit' : primary ? 'inferred' : 'unresolved';
  const subject = /\b(?:for|about|of|featuring|showing)\s+(?!(?:tik\s?tok|reels?|youtube|shorts|instagram|ig|social media)\b|\d+\s*(?:s|sec|seconds|fps)\b)\S/.test(text);
  if (!primary || (!named && primary === '07' && !subject)) {
    ask('subject', 'What should the viewer see or understand, and what should change on screen?');
  }
  const styles = [primary, companion].filter(Boolean);
  const typeLed = ['02', '04', '09'].includes(primary);
  const aesthetic = unique(text.match(aesthetics) ?? []);
  const palette = unique(text.match(colors) ?? []);
  const reduced = /\b(?:reduced? motion|low motion|motion sensitive|gentle|accessible motion)\b/.test(words);
  const expressive = /\b(?:playful|bold|expressive|retro|glitch|neon|high energy)\b/.test(words);
  const register = expressive && !reduced ? 'expressive-pop' : 'clean-ui';
  // A format or blueprint is not evidence for an aesthetic or a transition.
  // Keep these outside the storyboard locks so the director can choose later.
  sources.aesthetic = aesthetic.length ? 'explicit' : 'unspecified';
  // A product can itself be a pan. Keep common object names out of camera cues.
  const direction = words.replace(/\b(?:frying|sauce|cake|grill|sheet|holding a) pans?\b/g, ' ');
  const requestedMotion = unique(direction.match(motions) ?? []);
  sources.requestedMotion = requestedMotion.length ? 'explicit' : 'unspecified';
  sources.register = expressive || reduced ? 'inferred' : 'default';
  sources.motionBudget = 'inferred';
  const motionBudget = reduced || /\b(?:hold|pause|burst hold|reading time)\b/.test(words) ||
    ['05', '10', '14'].includes(primary) ? 'burst-hold' : 'continuous';

  const terms = tags.filter(t => words.includes(' ' + t + ' '));
  const aliases = [
    [/\b(?:tap|click|pointer)\b/, 'cursor'], [/\b(?:kinetic|words|lyrics?|text|letters)\b/, 'type'],
    [/\b(?:close up|detail)\b/, 'macro'], [/\b(?:rotate|spin)\b/, 'orbit'], [/\b(?:beat|bpm)\b/, 'pulse'],
    [/\b(?:checklist|counter)\b/, 'progress'], [/\b(?:paper|collage|grain)\b/, 'texture'],
  ];
  for (const [re, tag] of aliases) if (re.test(words)) terms.push(tag);
  // Give subject words a chance to outrank a generic mechanism inside the same style.
  const subjects = words.match(/\b(?:river|watch|bottle|headphones?|sneaker|phone|perfume|speaker|calendar|terminal|keyboard|pin|maps?|menu|station|score|coffee|search|chart|city|waveform|player|paper|rings?|dots?|cards?|stadium)\b/g) ?? [];
  const query = [...terms, ...subjects];
  const excludeTags = excludedTags(avoid, requestedMotion, reduced);
  const references = styles.length ? lookup(styles, query, {includePrimary: true, excludeTags}) : [];
  if (styles.length && !references.length && excludeTags.length) {
    notices.push('No indexed example matches the motion constraints. Keep the original brief in charge.');
  }
  const lead = references[0];
  if (lead && query.length && !query.some(term => lead.tags.includes(term) ||
      (lead.name + ' ' + lead.cue).toLowerCase().includes(term))) {
    notices.push('The first citation is a style example only. No primary clip matched the search terms.');
  }
  const shards = ['style-archetypes.md', 'pacing-timing.md'];
  if (typeLed || /\b(?:font|words?|title|captions?|type|text|lyrics?)\b/.test(text)) shards.push('typography.md');
  if (!typeLed || /\b(?:camera|zoom|transition|wipe|orbit|morph)\b/.test(text)) shards.push('camera-transitions.md');
  shards.push(...styles.map(id => 'clips/' + id + '.jsonl'));
  return {primary, companion, loop, aesthetic, requestedMotion, palette, register, motionBudget, reduced, shards, references};
}

export function parseBrief(request) {
  if (typeof request !== 'string' || !request.trim()) throw new Error('Provide a motion brief as text.');
  const questions = [], notices = [], sources = {};
  function ask(code, question) {
    if (!questions.some(q => q.code === code)) questions.push({code, question});
  }
  const context = {ask, notices, sources};
  const {text, avoid, gifRates} = normalize(request);
  const canvases = parseCanvas(text, context);
  const vertical = canvases.some(c => c.ratio === '9:16');
  const intent = route(text, vertical, context, avoid);
  const timing = parseTime(text, {...intent, vertical}, context);
  const deliverySpec = delivery(text, context, avoid, gifRates);
  if (avoid.some(term => term.replace(/\s/g, '') === timing.fps + 'fps')) {
    ask('fps', 'Which final frame rate should replace the excluded rate?');
  }
  if (avoid.some(term => Number(/^(\d+(?:\.\d+)?)\s*(?:s|sec(?:ond)?s?)$/.exec(term)?.[1]) === timing.durationSec)) {
    ask('duration', 'What runtime should replace the excluded duration?');
  }
  if (canvases.some(c => avoid.some(term => term.replace(/\s/g, '') === c.ratio ||
      term.replace(/\s/g, '') === c.width + 'x' + c.height ||
      (term === 'square' && c.ratio === '1:1') || (term === 'vertical' && c.height > c.width)))) {
    ask('canvas', 'Which canvas should replace the excluded framing?');
  }
  if (deliverySpec.outputs.some(o => avoid.includes(o))) {
    deliverySpec.outputs = deliverySpec.outputs.filter(o => !avoid.includes(o));
    ask('format', 'Which output should replace the excluded format?');
  }
  if (intent.reduced) notices.push('Use a steady camera and state changes. Avoid flashes, shake and rapid travel.');
  if (/\b(?:same as|match|copy|recreate)\s+(?:an? |the |this |that |my )?(?:reference|example|previous|attached|original)\b/.test(text)) {
    ask('reference', 'Which available reference and which qualities should guide the original edit?');
  }

  const {fps, durationInFrames, beats} = timing;
  const styleId = routes.find(r => r.styleId.startsWith(intent.primary + '-'))?.styleId;
  const locks = questions.length ? [] : canvases.map(({width, height}) => ({
    width, height, fps, durationInFrames, styleId,
    brief: {canvas: {width, height}, fps, durationSec: durationInFrames / fps,
      ...(intent.loop && beats ? {loopBeats: beats} : {}),
      motionBudget: intent.motionBudget, register: intent.register},
  }));
  return {status: questions.length ? 'clarify' : 'proposed', canvases, ...timing, ...deliverySpec,
    ...intent, avoid: unique(avoid), sources, questions, notices, locks};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const input = process.argv.length > 2 ? process.argv.slice(2).join(' ') : readFileSync(0, 'utf8');
    console.log(JSON.stringify(parseBrief(input), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
