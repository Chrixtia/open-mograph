export const lyricVideoSource = String.raw`import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {useWaitForFonts} from './kit/fonts';
import board from '../storyboard.json';
import cues from '../word-cues.json';
import tokens from '../references/tokens.json';

type Line = {
  start: number;
  end: number;
  text: string;
  words: string[];
  onsets: Array<number | undefined>;
};

const splitWords = (text: string) => text.trim().split(/\s+/u).filter(Boolean);
const normalizeWord = (word: string) => {
  const normalized = word.normalize('NFKC').toLowerCase();
  return normalized.replace(/^\p{P}+|\p{P}+$/gu, '') || normalized;
};

function compileLines(): Line[] {
  if (cues.fps !== board.fps) {
    throw Error('word-cues.json fps must match storyboard.json');
  }

  const lines = board.scenes.map(scene => {
    const text = scene.lyricOrHeadline ?? '';
    const words = splitWords(text);
    return {
      start: scene.startFrame,
      end: scene.startFrame + scene.durationInFrames,
      text,
      words,
      onsets: words.map((): number | undefined => undefined),
    };
  });

  const nextWord = lines.map(() => 0);
  let previousTime = -Infinity;
  for (const [index, cue] of cues.wordCues.entries()) {
    const label = 'word-cues.json cue ' + (index + 1);
    if (typeof cue.word !== 'string' || splitWords(cue.word).length !== 1 ||
        !Number.isFinite(cue.timeSec) || cue.timeSec < 0 || cue.timeSec < previousTime) {
      throw Error(label + ' needs one word and a finite onset in chronological order');
    }
    previousTime = cue.timeSec;
    const rawFrame = cue.timeSec * cues.fps;
    const nearestFrame = Math.round(rawFrame);
    const frame = Math.abs(rawFrame - nearestFrame) < 1e-7 ? nearestFrame : rawFrame;
    const sceneIndex = lines.findIndex(line => frame >= line.start && frame < line.end);
    if (sceneIndex < 0) throw Error(label + ' falls outside every storyboard scene');

    const line = lines[sceneIndex];
    const word = normalizeWord(cue.word.trim());
    const wordIndex = line.words.findIndex((visible, position) =>
      position >= nextWord[sceneIndex] && normalizeWord(visible) === word);
    if (wordIndex < 0) {
      throw Error(label + ' (' + cue.word + ') does not match the remaining words in "' + line.text + '"');
    }
    line.onsets[wordIndex] = frame;
    nextWord[sceneIndex] = wordIndex + 1;
  }
  return lines;
}

const lines = compileLines();
const sample = lines.map(line => line.text).join(' ');
const {colors, type, layout, motion} = tokens;
const family = JSON.stringify(type.family);
const serif = type.family === 'Instrument Serif';
const original = tokens.preset === 'default' && colors.background.toUpperCase() === '#171820' &&
  colors.ink.toUpperCase() === '#F9EEE3' && colors.accent.toUpperCase() === '#FFBD96';
const fontSpecs = ['760 100px "Inter Variable"', (serif ? 'italic ' : '') + type.weight + ' 100px ' + family,
  type.weight + ' 100px ' + family];
const pace = motion.pace === 'calm' ? 1.45 : motion.pace === 'punchy' ? 0.58 : 1;
const poster = layout === 'poster';
const split = layout === 'split';
const looks = [
  {field: '#171820', ink: '#F9EEE3', light: '#FFBD96', panel: '#26252E', align: 'left', rail: 366, width: 1520, matte: 'wipe', attack: 8, ruleOrigin: 'left', ruleHeight: 4},
  {field: '#242A27', ink: '#FFF2D9', light: '#FFD287', panel: '#38433A', align: 'center', rail: 900, width: 1540, matte: 'rise', attack: 7, ruleOrigin: 'center', ruleHeight: 9},
  {field: '#FFDFBF', ink: '#291D24', light: '#943623', panel: '#F2C69F', align: 'right', rail: 1354, width: 1510, matte: 'open', attack: 12, ruleOrigin: 'center', ruleHeight: 6},
] as const;

const palette = {
  field: colors.background, ink: colors.ink, light: colors.accent,
  panel: 'color-mix(in srgb, ' + colors.accent + ' 9%, ' + colors.background + ')',
};

const ease = (frame: number, start: number, end: number) =>
  interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(0.23, 1, 0.32, 1),
  });

export const MainComp: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const ready = useWaitForFonts(fontSpecs, {sample, strict: true});
  const index = lines.findIndex(line => frame >= line.start && frame < line.end);
  const shot = looks[Math.max(0, index) % looks.length];
  const look = original ? shot : {...shot, ...palette};
  const line = lines[index];
  if (!line || !ready) return <AbsoluteFill style={{backgroundColor: look.field}} />;

  const local = frame - line.start;
  const duration = line.end - line.start;
  const scale = Math.min(width / 1920, height / 1080);
  const last = index === lines.length - 1;
  const entry = ease(local, 0, 14 * pace);
  const push = motion.camera === 'push' ? 0.94 + 0.06 * ease(local, 0, duration * 0.8) : 1;
  const handoff = last ? 0 : ease(local, Math.max(0, duration - 13), duration);
  const previous = index > 0 ? looks[(index - 1) % looks.length] : look;
  const railLeft = previous.rail + (look.rail - previous.rail) * entry;
  const longestWord = Math.max(1, ...line.words.map(word => [...word].length));
  const typeWidth = type.family === 'JetBrains Mono Variable' ? 2650 : 3530;
  const fontSize = Math.max(58, Math.min(158, typeWidth / Math.max(22, [...line.text].length), 1550 / Math.max(8, longestWord)));
  const align = split ? 'left' : poster || !original ? 'center' : look.align;
  const cueIndex = line.onsets.reduce<number>((mostRecent, onset, word) =>
    onset !== undefined && frame >= onset ? word : mostRecent, -1);

  return (
    <AbsoluteFill style={{backgroundColor: look.field, overflow: 'hidden'}}>
      <div style={{
        width: 1920, height: 1080, position: 'absolute', left: '50%', top: '50%',
        transform: 'translate(-50%, -50%) scale(' + scale + ')', color: look.ink, overflow: 'hidden',
      }}>
        <div aria-hidden style={{
          position: 'absolute', inset: 0, background: look.panel,
          clipPath: split ? 'inset(0 0 0 ' + (66 - entry * 8) + '%)'
            : poster ? 'circle(' + (330 + 95 * entry) + 'px at 50% 50%)'
            : 'polygon(' + railLeft + 'px 0, ' + (railLeft + 413) + 'px 0, ' +
            (railLeft + 85) + 'px 100%, ' + (railLeft - 330) + 'px 100%)',
        }} />
        <div aria-hidden style={{
          position: 'absolute', left: 148, right: 148, top: 676, height: 2,
          backgroundColor: look.ink, opacity: 0.28,
        }} />
        <div aria-hidden style={{
          position: 'absolute', left: 148, right: 148, top: 674, height: 6,
          backgroundColor: look.light,
          transform: 'scaleX(' + handoff + ')', transformOrigin: index % 2 === 0 ? 'left' : 'right',
        }} />
        <div style={{
          position: 'absolute', bottom: 426, left: (1920 - look.width) / 2, width: look.width,
          textAlign: align, fontFamily: original && serif ? '"Inter Variable"' : family,
          fontWeight: original && serif ? 760 : type.weight, transform: 'scale(' + push + ')',
          transformOrigin: align + ' bottom', fontSize, lineHeight: 1.1, letterSpacing: serif && !original ? '-0.018em' : '-0.055em',
        }}>
          {line.words.map((word, position) => {
            const onset = line.onsets[position];
            const active = position === cueIndex;
            const accent = active && onset !== undefined ? ease(frame, onset, onset + look.attack * pace) : 0;
            const hidden = 100 * (1 - accent);
            const clipPath = look.matte === 'wipe' ? 'inset(0 ' + hidden + '% 0 0)'
              : look.matte === 'rise' ? 'inset(' + hidden + '% 0 0 0)'
              : 'inset(0 ' + hidden / 2 + '% 0 ' + hidden / 2 + '%)';
            const resolve = position === line.words.length - 1;
            return (
              <React.Fragment key={position}>
                {resolve && (poster || split) ? <br /> : position > 0 ? ' ' : null}
                <span style={{
                  position: 'relative', display: 'inline-block', maxWidth: '100%', overflowWrap: 'anywhere',
                  color: look.ink, textAlign: 'start',
                  ...(resolve ? {
                    fontFamily: family, fontWeight: type.weight, fontStyle: serif ? 'italic' : 'normal',
                    fontSize: poster ? '1.85em' : split ? '1.4em' : '1.14em', letterSpacing: '-0.018em', paddingRight: '0.05em',
                  } : {}),
                }}>
                  {word}
                  {active && <>
                    <span aria-hidden style={{
                      position: 'absolute', inset: 0, paddingRight: 'inherit', color: look.light, clipPath,
                    }}>{word}</span>
                    <span aria-hidden style={{
                      position: 'absolute', left: '4%', right: '4%', bottom: '-0.045em', height: look.ruleHeight,
                      backgroundColor: look.light, transform: 'scaleX(' + accent + ')',
                      transformOrigin: look.ruleOrigin,
                    }} />
                  </>}
                </span>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
`;
