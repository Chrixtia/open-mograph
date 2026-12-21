// Keep the positive and negative vocabulary in sync. These are cues for review,
// never a list of recommended colors or typefaces.
export const color = /#[a-f0-9]{6}\b|#[a-f0-9]{3}\b|\b(?:black|white|red|orange|yellow|green|blue|purple|pink|gray|grey|teal|lime|navy|cyan|magenta|gold|cream|brown|violet|lavender|mint|olive|coral|indigo|turquoise|beige|vermilion)\b/g;
const family = /\b(?:inter|roboto(?: flex)?|instrument serif|jetbrains mono|helvetica(?: neue)?|arial|poppins|montserrat|times new roman|open sans|lato|geist|space grotesk)\b/gi;
const knownFamily = new RegExp('^' + family.source + '$', 'i');
export const speech = /\b(?:voice(?:[- ]?over)?|narration|narrator|dialog(?:ue)?|speech|spoken[- ]word)\b/;
// For other names, require an explicit field. Quoting the family removes
// ambiguity around words that could start another clause.
const familyField = /\b(?:font(?:[- ]family)?|typeface)\s*[:=]\s*([\p{L}][\p{L}\p{N}_-]*(?:[ \t]+(?!(?:for|and|or|but|with|in|on|at|no|use|without|avoid|never|\d+\s*(?:s|fps|sec))\b)[\p{L}\p{N}_-]+){0,6})/giu;
const exclusions = [
  new RegExp('(?:light |dark |bright |pastel |neon )?(?:' + color.source + ')(?: gradients?)?'),
  /camera (?:shake|moves?|motion|movement)|shakes?|shaking|flashing|flash(?:es)?|strobe[s]?|glitch(?:es)?|parallax|cuts?|zoom[s]?|motion blur/,
  /halation|grain|3d|2d|gradients?|neon|glow|dark|audio|music|sound[- ]effects?|sounds?|sfx|foley|singing|vocals?|background music/,
  speech,
  /(?:sw|wh)oosh(?:es)?|impacts?|chimes?|risers?|clicks?|pops?|(?:sans[- ]serif|serif|italic|monospace)(?: fonts?)?/,
  family,
  /mp4|gif|webm|html|lottie|remotion|loop(?:ing)?|logos?|typography|lyrics?|ui|text|copy|captions?|collage|vertical|square/,
  /\d+(?:\.\d+)?\s*(?:fps|sec(?:ond)?s?|s|:\s*\d+)|\d+\s*x\s*\d+/,
].map(re => re.source).join('|');
const prohibited = new RegExp('^(?:an? |any |the )?(' + exclusions + ')\\b', 'i');

const negative = /\b(?:no|not|without|avoid|never|(?:do not|don['’]t) (?:use|add|include|show|write|say))\s+/gi;

function removeExclusions(input, avoid) {
  const lead = new RegExp(negative);
  let result = '', cursor = 0;
  for (let match; (match = lead.exec(input));) {
    let end = lead.lastIndex;
    let term = prohibited.exec(input.slice(end));
    if (!term) continue;
    result += input.slice(cursor, match.index) + ' ';
    while (term) {
      avoid.push(term[1].toLowerCase());
      end += term[0].length;
      const separator = /^\s*(?:,\s*(?:(?:and|or)\s+)?|(?:and|or|nor)\s+)/i.exec(input.slice(end));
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

// Extract before lowercasing or Unicode normalization. A font or a headline
// can itself contain a color, a timecode, an exclusion, or an output format.
function literals(request, avoid) {
  const copy = [], fonts = [], excludedCopy = [];
  const quoted = /"([^"]+)"|“([^”]+)”|‘((?:[^’]|’(?=[\p{L}\p{N}]))+)’|(?<![\p{L}\p{N}])'((?:[^']|'(?=[\p{L}\p{N}]))+)'/gu;
  const denied = new RegExp(negative.source + '(?:the )?$');
  const masked = request.replace(quoted, (match, a, b, c, d, index) => {
    const value = a ?? b ?? c ?? d;
    const before = request.slice(0, index).toLowerCase();
    const after = request.slice(index + match.length);
    const font = /\b(?:font(?:[- ]family)?|typeface)\s*[:=]?\s*$/.exec(before);
    const namedFace = knownFamily.test(value) && /\b(?:use|using|set in|in|with)\s+$/.test(before) &&
      /^\s+for (?:the )?(?:headlines?|titles?|body|captions?|type|text)\b/i.test(after);
    if (font || namedFace || /^\s+(?:as (?:the )?)?(?:font|typeface)\b/i.test(after)) {
      if (denied.test(before.slice(0, font?.index ?? index))) {
        avoid.push(value.toLowerCase());
      } else fonts.push(value);
      return '. ';
    }
    const cue = /\b(?:headline|copy|titles?|text|words?|says?|reads?|reading|phrase|captions?|use|show|write|set|end (?:on|with))\s*[:=]?\s*$/.exec(before);
    if (denied.test(before) || (cue && denied.test(before.slice(0, cue.index)))) {
      excludedCopy.push(value);
      return ' ';
    }
    if (cue || (copy.length && /["”’']\s*(?:,\s*)?(?:and\s+)?$/i.test(before))) {
      copy.push(value);
      return ' ';
    }
    return match;
  }).replace(familyField, (match, name, index, input) => {
    if (denied.test(input.slice(0, index).toLowerCase())) avoid.push(name.toLowerCase());
    else fonts.push(name);
    return ' ';
  });
  return {masked, copy, fonts, excludedCopy};
}

export function normalize(request) {
  const avoid = [];
  const {masked, copy, fonts, excludedCopy} = literals(request, avoid);
  const normalized = masked.normalize('NFKC').replace(/[×✕]/g, 'x').replace(/[–—‑]/g, '-')
    .replace(/\b(audio|sound[- ]effects?|sound|sfx|foley|music)\s*(?:[:=]\s*|\s+)(?:off|none|disabled)\b/gi, 'no $1');
  const positive = removeExclusions(normalized, avoid)
    .replace(family, (name, index, input) => {
      // Avoid treating an organization or subject (e.g. Inter Milan) as a font instruction.
      if (!/\b(?:font|typeface|type|set in|in|use|using|with|family)\s*[:=]?\s*$/i.test(input.slice(0, index)) &&
          !/^\s*(?:font|typeface|bold|italic|regular|variable|[1-9]00)\b/i.test(input.slice(index + name.length))) return name;
      fonts.push(name);
      return ' ';
    })
    .toLowerCase()
    .replace(/\b(?:source(?: clip| footage| video)?|input|reference clip)\s*(?:is |lasts |: ?)?\d+(?:\.\d+)?[ -]*(?:s|secs?|seconds?|minutes?|min)\b/g, ' ')
    .replace(/\b\d+(?:\.\d+)?[ -]*(?:s|secs?|seconds?|minutes?|min)\s+(?:source|input|raw footage|reference clip)\b/g, ' ');
  const source = /\b(?:source(?: footage)?|input|footage|original clip|shot|filmed|captured)\s*(?:(?:is|at|in)\s+|:\s*)?(\d+(?:\.\d+)?\s*fps|\d+\s*[x:]\s*\d+)\b|\b(\d+(?:\.\d+)?\s*fps|\d+\s*[x:]\s*\d+)\s+(?:source|input|footage)\b/g;
  const gifRate = /\b(\d+(?:\.\d+)?)\s*fps\s+(?:readme |preview )?gif\b|\bgif(?: preview)? (?:at |@ ?)?(\d+(?:\.\d+)?)\s*fps\b/g;
  const gifRates = new Set();
  const text = positive.replace(source, ' ').replace(gifRate, (_, before, after) => {
    gifRates.add(+(before ?? after));
    return 'gif';
  });
  return {text, copy, excludedCopy, fonts: [...new Set(fonts)], avoid: [...new Set(avoid)], gifRates: [...gifRates]};
}
