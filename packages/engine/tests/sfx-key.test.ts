import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chimeFreqForKey} from '../src/sfx.js';

test('chime keys preserve whitespace, mode, case and accidental parsing', () => {
  for (const mode of ['', 'major', 'minor', 'min', 'maj', 'm']) {
    assert.equal(chimeFreqForKey(` \t a \t${mode}\n `), chimeFreqForKey('A'));
    assert.equal(chimeFreqForKey(`F#${mode}`), chimeFreqForKey('F♯'));
    assert.equal(chimeFreqForKey(` Eb ${mode} `), chimeFreqForKey('E♭'));
  }
  assert.ok(Math.abs(chimeFreqForKey('C') - 1046.5) < 0.1);
  for (const invalid of ['', 'H major', 'A Major', 'C #', 'C##', 'A major extra']) {
    assert.throws(() => chimeFreqForKey(invalid), RangeError);
  }
});

test('chime keys handle long whitespace on valid and malformed input', () => {
  const padding = ' '.repeat(100_000);
  assert.equal(chimeFreqForKey(padding + 'A' + padding), chimeFreqForKey('A'));
  assert.equal(chimeFreqForKey('A' + padding + 'minor'), chimeFreqForKey('A'));
  assert.throws(() => chimeFreqForKey('A' + padding + 'invalid'), RangeError);
});
