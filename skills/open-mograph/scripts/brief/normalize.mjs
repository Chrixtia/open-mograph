// Only strip recognized exclusions. Free-form art direction stays with the original brief.
export const aesthetics = /\b(?:minimal(?:ist)?|modern|soft|pastel|vibrant|warm|cool|muted|bold|clean|premium|tactile|glass|flat|swiss|bauhaus|brutalist|editorial|monochrome|cinematic|playful|expressive|restrained|quiet|calm|luxury|dark|light|retro|grainy|grain|halation|neon|glitch|photoreal(?:istic)?|hand[- ]drawn|isometric|2d|3d)\b/g;
export const colors = /#[a-f0-9]{6}\b|#[a-f0-9]{3}\b|\b(?:black|white|red|orange|yellow|green|blue|purple|pink|gray|grey|teal|lime|navy|cyan|magenta|gold|cream)\b/g;
export const motions = /\b(?:(?:locked(?:[- ]off)?|static|fixed|stationary) camera|camera (?:shake|drift|moves?|movements?|motions?|zooms?|pans?|tilts?|orbits?|tracking)|(?:move|moving) (?:the )?camera|movement of the camera|motion blur|morph(?:s|ing)?|parallax|bounc(?:e|es|ing)|overshoot|whip(?:[- ]pans?)?|pans?|panning|zoom(?:s|ing)?|wipes?|(?:cross[- ]?)?fad(?:e|es|ing)(?:[- ](?:in|out))?|dissolv(?:e|es|ing)|spin(?:s|ning)?|rotat(?:e|es|ing|ion|ions)|hard cuts?|holds?|pauses?|orbit(?:s|ing)?|dolly(?:[- ](?:in|out))?|push[- ]in|pull[- ]out|tilt(?:s|ing)?|rack focus|tracking shot|stop[- ]motion)\b/g;
const exclusions = [
  /premium[- ]morph(?:s|ing)?/,
  motions, aesthetics, colors,
  /shakes?|shaking|flashing|flash(?:es)?|strobe[s]?|glitches|cuts?|springs?|drift|transitions?/,
  /glow|gradients?|audio|music|sound effects?|sound|sfx|foley|voiceover|singing|vocals?|background music/,
  /mp4|gif|webm|html|lottie|remotion|loop(?:ing)?|logos?|typography|lyrics?|ui|text|copy|captions?|collage|vertical|square/,
  /\d+(?:\.\d+)?\s*(?:fps|sec(?:ond)?s?|s|:\s*\d+)|\d+\s*x\s*\d+/,
].map(re => re.source).join('|');
const prohibited = new RegExp('^(?:an? |any )?(' + exclusions + ')\\b', 'i');

function removeExclusions(input, avoid) {
  const lead = /\b(?:no|without|avoid|(?:never|(?:do )?not|don['’]t)(?: (?:use|add|include))?)\s+/g;
  let result = '', cursor = 0;
  for (let match; (match = lead.exec(input));) {
    let end = lead.lastIndex;
    let term = prohibited.exec(input.slice(end));
    if (!term) continue;
    result += input.slice(cursor, match.index) + ' ';
    while (term) {
      avoid.push(term[1]);
      end += term[0].length;
      if (/^(?:orbit|pan|tilt|zoom|shake)/.test(term[1])) {
        end += /^ the camera\b/.exec(input.slice(end))?.[0].length ?? 0;
      }
      const separator = /^\s*(?:,\s*(?:(?:and|or)\s+)?|(?:and|or|nor)\s+)/.exec(input.slice(end));
      term = separator && prohibited.exec(input.slice(end + separator[0].length));
      // A following clause can begin with a positive noun, e.g. “no captions, lyric video”.
      if (term && separator[0].includes(',')) {
        const rest = input.slice(end + separator[0].length + term[0].length);
        if (/^\s+(?!(?:or|and|nor)\b)\w/.test(rest)) term = null;
      }
      if (term) end += separator[0].length;
    }
    cursor = lead.lastIndex = end;
  }
  return result + input.slice(cursor);
}

export function normalize(request) {
  const normalized = request.normalize('NFKC').toLowerCase().replace(/[×✕]/g, 'x').replace(/[–—‑]/g, '-');
  const avoid = [];
  // A headline can itself contain dimensions, timings or a negation.
  const masked = normalized.replace(/\b(headline|copy|title|text|words?|says?|read(?:ing)?|phrase|caption)[: ]+\s*(?:"[^"]*"|“[^”]*”|'[^']*')/g, '$1');
  const positive = removeExclusions(masked, avoid)
    .replace(/\b(?:source(?: clip| footage| video)?|input|reference clip)\s*(?:is |lasts |: ?)?\d+(?:\.\d+)?[ -]*(?:s|secs?|seconds?|minutes?|min)\b/g, ' ')
    .replace(/\b\d+(?:\.\d+)?[ -]*(?:s|secs?|seconds?|minutes?|min)\s+(?:source|input|raw footage|reference clip)\b/g, ' ');
  const source = /\b(?:source(?: footage)?|input|footage|original clip|shot|filmed|captured)\s*(?:(?:is|at|in)\s+|:\s*)?(\d+(?:\.\d+)?\s*fps|\d+\s*[x:]\s*\d+)\b|\b(\d+(?:\.\d+)?\s*fps|\d+\s*[x:]\s*\d+)\s+(?:source|input|footage)\b/g;
  const gifRate = /\b(\d+(?:\.\d+)?)\s*fps\s+(?:readme |preview )?gif\b|\bgif(?: preview)? (?:at |@ ?)?(\d+(?:\.\d+)?)\s*fps\b/g;
  const gifRates = new Set();
  const text = positive.replace(source, ' ').replace(gifRate, (_, before, after) => {
    gifRates.add(+(before ?? after));
    return 'gif';
  });
  return {text, avoid: [...new Set(avoid)], gifRates: [...gifRates]};
}

// Index tags are coarse. Reject direct conflicts and keep the remaining
// citations as leads for review, not positive instructions from the brief.
export function excludedTags(avoid, requested, reduced) {
  const blocked = new Set();
  const terms = avoid.join(' ');
  if (reduced || requested.some(term => /^(locked|static|fixed|stationary)/.test(term)) ||
      /\b(?:camera (?:moves?|movements?|motions?)|(?:move|moving) (?:the )?camera|movement of the camera)\b/.test(terms)) {
    for (const tag of ['orbit', 'zoom', 'tracking']) blocked.add(tag);
  }
  if (/\bmorph/.test(terms)) blocked.add('morph');
  if (/\b(?:orbit|spin|rotat)/.test(terms)) blocked.add('orbit');
  if (/\b(?:zoom|push[- ]in|pull[- ]out)/.test(terms)) blocked.add('zoom');
  if (/\b(?:pans?|panning|tracking|dolly)\b/.test(terms)) blocked.add('tracking');
  if (/\bwipes?\b/.test(terms)) blocked.add('wipe');
  if (/\b(?:holds?|pauses?)\b/.test(terms)) blocked.add('hold');
  return [...blocked];
}
