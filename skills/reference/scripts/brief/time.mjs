const small = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
const unique = values => [...new Set(values)];

export function parseTime(input, {primary, vertical, loop}, {ask, sources, notices}) {
  const text = input.replace(/\b([a-z]+)(?=[ -](?:seconds?|minutes?|beats?)\b)/g,
    word => small.includes(word) ? String(small.indexOf(word)) : word)
    .replace(/\b(\d+(?:\.\d+)?)\s*(?:or|and|\/)\s*(\d+(?:\.\d+)?)\s*fps\b/g, '$1 fps $2 fps')
    .replace(/\b(\d+(?:\.\d+)?)\s*(?:or|\/)\s*(\d+(?:\.\d+)?)\s*(s|sec(?:ond)?s?|minutes?|min)\b/g, '$1 $3 or $2 $3')
    .replace(/\b(?:19)?[5-9]0s(?=[- ](?:style|aesthetic|inspired|throwback|retro|look|vibe)\b)/g, ' ')
    .replace(/\b\d+(?:\.\d+)?\s*[:x]\s*\d+(?:\.\d+)?\s+frame\b/g, ' ')
    .replace(/\b\d+[ -]*(?:f|frames?)(?=\s+(?:hit|impact|cut|wipe|flash|hold|fade|transition|glitch|gap|lag|offset)\b)/g, ' ')
    .replace(/\b(2[345]|30|50|60)p\b/g, '$1fps')
    // Explicit prefix notation, e.g. “fps: 24”, and standalone @30.
    .replace(/(?:^|(?<=[,;.\n ])(?<!\d ))(?:fps|frame rate)\s*[:=]?\s*(\d+(?:\.\d+)?)\b/g, '$1fps')
    .replace(/\b(\d+(?:\.\d+)?[ -]*(?:sec(?:ond)?s?|s))\s+at\s+(\d+(?:\.\d+)?)(?=\s*(?:[,.;]|$))/g, '$1 at $2fps')
    .replace(/@\s*(\d+(?:\.\d+)?)(?=\s*(?:[,;]|[.](?!\d)|$))/g, '$1fps');
  const numbers = re => unique([...text.matchAll(re)].map(m => Number(m[1])));
  const rates = numbers(/(?<![\w.])(-?\d+(?:\.\d+)?)\s*(?:fps|frames?\s*(?:per|\/)\s*sec(?:ond)?|p\s+frame rate)\b/g);
  const fps = rates.length > 1 ? null : rates[0] ?? 60;
  sources.fps = rates.length ? 'explicit' : 'default';
  if (rates.length > 1) ask('fps', 'Which final frame rate should I use for ' + rates.join(' or ') + ' fps?');
  else if (![24, 30, 60].includes(fps)) {
    ask('fps', 'The storyboard supports 24, 30 or 60 fps. Is a supported master acceptable for the requested ' + fps + ' fps, or is exact delivery essential?');
  }

  const bpm = numbers(/\b(\d+(?:\.\d+)?)\s*bpm\b/g);
  const beats = numbers(/\b(\d+(?:\.\d+)?)[ -]*beats?\b/g);
  const frames = numbers(/(?<![\w.])(-?\d+)[ -]*(?:frames?(?!\s*(?:per|\/))|f)\b/g);
  const durations = [], segments = [];
  const remaining = text.replace(/\b(\d{1,2}):([0-5]\d):([0-5]\d)\b/g, (_, h, m, s) => {
    durations.push(+h * 3600 + +m * 60 + +s);
    return ' ';
  }).replace(/\b(\d+(?:\.\d+)?)[ -]*(?:m|min(?:ute)?s?)\s*(?:and\s+)?(\d+(?:\.\d+)?)[ -]*(?:s|sec(?:ond)?s?)\b/g,
    (_, mins, secs) => { durations.push(+mins * 60 + +secs); return ' '; });
  for (const m of remaining.matchAll(/(?<![\w.])(-?(?:\d+(?:\.\d+)?|\.\d+))[ -]*(ms|s|secs?|seconds?|m|mins?|minutes?)\b/g)) {
    const part = /^\s+(?:hook|intro|outro|transition|hold|fade|end card|opening)\b/.test(remaining.slice(m.index + m[0].length)) ||
      /\b(?:hook|intro|outro|transition|hold|fade|end card|opening)\s+(?:(?:for|lasts?|takes?)\s+)?$/.test(remaining.slice(0, m.index));
    (part ? segments : durations).push(Number(m[1]) * (m[2] === 'ms' ? 0.001 : m[2].startsWith('m') ? 60 : 1));
  }
  for (const m of remaining.matchAll(/\b(\d{1,2}):([0-5]\d)\b/g)) {
    if (m[1].startsWith('0') || m[2].startsWith('0') || (+m[1] <= 5 && +m[2] >= 10)) durations.push(+m[1] * 60 + +m[2]);
  }
  const range = /\b(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)\s*(?:s|sec(?:ond)?s?)\b/.exec(text);
  if (range) {
    ask('duration', 'Which runtime within ' + range[1] + '–' + range[2] + ' seconds should I lock?');
  }
  if (bpm.length > 1 || beats.length > 1 || bpm[0] === 0 || beats[0] === 0) {
    ask('tempo', 'What positive tempo and beat count define the target span?');
  }
  if (!durations.length && !frames.length && !beats.length && segments.length) {
    if (segments.length === 1) durations.push(segments[0]);
    else ask('duration', 'What total runtime should contain the individual segments?');
  }
  const correction = /\b(?:actually|change (?:it|the runtime) to|make that)\s+(\d+(?:\.\d+)?)[ -]*(?:s|sec(?:ond)?s?)\b/.exec(remaining);
  const seconds = correction ? [Number(correction[1])] : unique(durations);
  const spans = [...seconds];
  if (frames.length && fps > 0) spans.push(...frames.map(f => f / fps));
  if (beats[0] && bpm[0]) spans.push(beats[0] * 60 / bpm[0]);
  if (beats[0] && !bpm.length && !spans.length) ask('tempo', 'What BPM or timed music span defines those beats?');
  if (!spans.length && /\b(?:match|sync to|length of|as long as)\s+(?:the |my )?(?:audio|music|track|song|voiceover|clip)\b/.test(text)) {
    ask('duration', 'Which source or time range should determine the runtime?');
  }
  if (spans.some(t => t <= 0 || !Number.isFinite(t))) ask('duration', 'What positive runtime should I use?');
  const conflict = spans.some(t => Math.abs(t - spans[0]) > 1e-7);
  if (conflict) {
    ask('duration', 'The supplied times, frames or beats do not agree. Which span sets the final runtime?');
  }
  sources.duration = seconds.length ? 'explicit' : frames.length ? 'frames' : beats.length ? 'beats' : 'default';
  const fallback = loop ? 4 : primary === '10' ? 3 : primary === '06' ? 20 :
    vertical || ['03', '05', '14'].includes(primary) ? 15 : 12;
  const unresolved = range || (!spans.length && (frames.length || beats.length)) || conflict;
  const durationSec = unresolved ? null : spans[0] ?? fallback;
  const wordCount = /\b(\d+)[ -]+words?\b/.exec(text);
  if (wordCount && durationSec > 0 && Number(wordCount[1]) / 3.5 > durationSec) {
    ask('readability', 'The stated word count exceeds the reading budget. Should I shorten the copy or extend the duration?');
  }
  const exact = durationSec !== null && fps > 0 ? durationSec * fps : null;
  const durationInFrames = exact === null ? null : Math.round(exact);
  if (exact !== null && (!Number.isSafeInteger(durationInFrames) || durationInFrames < 30)) {
    ask('duration', 'The storyboard needs at least 30 frames. Can I change the span or frame rate?');
  } else if (exact !== null && Math.abs(exact - durationInFrames) > 1e-7) {
    if (/\b(exact|exactly|frame accurate)\b/.test(text)) ask('duration', 'The exact duration lands between frames. Which frame boundary should I use?');
    notices.push('Nearest whole-frame runtime is ' + durationInFrames + ' frames at ' + fps + ' fps.');
  }
  return {fps, durationSec, durationInFrames, beats: beats[0] ?? null, bpm: bpm[0] ?? null};
}
