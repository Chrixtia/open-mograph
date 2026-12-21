// Build an offline playback page after QA. No third-party player or network requests.
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {evalTrackWithVelocity} from '@open-mograph/math';
import {duration, hardwareCurves, railCurves, waterCurves} from '../src/studies/timing';
import briefs from '../src/studies/briefs.json';

const out = 'out/studies/';
const settings = {
  Nightjar: {
    track: railCurves.distance,
    title: 'Travel along the track',
    unit: 'px/frame',
    anchor: 216,
    factor: 1,
  },
  Freshwater: {
    track: waterCurves.tide,
    title: 'Vertical wave motion',
    unit: 'px/frame',
    anchor: 130,
    factor: 1,
  },
  Cadence: {
    track: hardwareCurves.turn,
    title: 'Turn around the Y axis',
    unit: '°/frame',
    anchor: 210,
    factor: 180 / Math.PI,
  },
};

function film({id, prompt}: (typeof briefs)[number]) {
  const {track, title, unit, anchor, factor} = settings[id as keyof typeof settings];
  const file = readFileSync(out + id + '.mp4');
  const qa = JSON.parse(readFileSync(out + 'reports/' + id + '-60.json', 'utf8'));
  const decoded = JSON.parse(readFileSync(out + 'reports/' + id + '-content.json', 'utf8'));
  if (
    qa.sha256 !== createHash('sha256').update(file).digest('hex') ||
    qa.status !== 'PASS' ||
    qa.sha256 !== decoded.sha256 ||
    !decoded.passed
  ) {
    throw Error('Run the complete QA stage for ' + id + ' first.');
  }

  let observation: string;
  if (id === 'Nightjar') {
    const shifts = new Intl.ListFormat('en', {type: 'conjunction'}).format(
      decoded.leftwardBridgeShiftPx.map(String)
    );
    observation =
      'Between frames 206 and 226 the bridge moves left by ' +
      shifts +
      ' pixels in four five-frame steps. The train keeps moving through moonlight.';
  } else if (id === 'Freshwater') {
    const [first, end] = decoded.answerFrames;
    observation =
      'Negative values move the wave upward to cover the change of text. All ' +
      (end - first) +
      ' frames of the answer show one highlighted drop and 39 blue drops in the same positions.';
  } else {
    const hits = decoded.hits.map((hit: {lightPeakFrame: number; attackFrame: number}) =>
      Math.abs(hit.lightPeakFrame - hit.attackFrame)
    );
    observation =
      'As the instrument turns, the pad lights play the rhythm. Across the six marked kick and snare hits, the largest measured light-to-sound offset is ' +
      Math.max(...hits) +
      ' frames.';
  }
  const velocity = [track.keys, track.matched].map((keys) =>
    Array.from({length: duration}, (_, i) =>
      Number((evalTrackWithVelocity(i, keys).velocity * factor).toFixed(4))
    )
  );
  return {
    id,
    prompt,
    title,
    unit,
    anchor,
    velocity,
    observation,
    lufs: qa.loudness.integrated_lufs,
    peak: qa.loudness.true_peak_dbtp,
    src: 'data:video/mp4;base64,' + file.toString('base64'),
  };
}

const template = readFileSync('scripts/study-report.html', 'utf8');
const data = JSON.stringify(briefs.map(film)).replaceAll('<', '\\u003c');
writeFileSync(
  out + 'films.html',
  template.replace('/* FILMS */ []', () => data)
);
console.log('Open ' + out + 'films.html in a browser after the blind review.');
