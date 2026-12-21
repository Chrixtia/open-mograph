// Only strip recognized exclusions. Free-form art direction stays with the original brief.
const exclusions = [
  /camera (?:shake|moves?|motion|movement)|shakes?|shaking|flashing|flash(?:es)?|strobe[s]?|glitch(?:es)?|parallax|(?:hard )?cuts?|zoom(?:s|ing)?|motion blur/,
  /(?:premium[- ])?morph(?:s|ing)?|bounce|bouncing|springs?|overshoot|whip(?:[- ]pans?)?|pans?|panning|wipes?|spins?|spinning|drift|camera drift|transitions?/,
  /halation|grain|3d|2d|gradients?|neon|glow|dark|audio|music|sound effects?|sound|sfx|foley|voiceover|singing|vocals?|background music/,
  /mp4|gif|webm|html|lottie|remotion|loop(?:ing)?|logos?|typography|lyrics?|ui|text|copy|captions?|collage|vertical|square/,
  /\d+(?:\.\d+)?\s*(?:fps|sec(?:ond)?s?|s|:\s*\d+)|\d+\s*x\s*\d+/,
].map(re => re.source).join('|');
const prohibited = new RegExp('^(?:an? |any )?(' + exclusions + ')\\b', 'i');

function removeExclusions(input, avoid) {
  const lead = /\b(?:no|not|without|avoid|never|don['’]t (?:use|add|include))\s+/g;
  let result = '', cursor = 0;
  for (let match; (match = lead.exec(input));) {
    let end = lead.lastIndex;
    let term = prohibited.exec(input.slice(end));
    if (!term) continue;
    result += input.slice(cursor, match.index) + ' ';
    while (term) {
      avoid.push(term[1]);
      end += term[0].length;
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
