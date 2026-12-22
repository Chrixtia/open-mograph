// Controlled input for the skill's CPU key. Run after npm run build.
// Use double-precision reference mixing independent of the runtime helpers.
import {keyScreen} from '@open-mograph/engine/vfx';

const decode = b => b <= 10 ? b / 3294.6 : ((b / 255 + .055) / 1.055) ** 2.4;
const encode = v => Math.round(255 * (v <= .0031308 ? 12.92*v : 1.055*v**(1/2.4) - .055));
const screen = [24, 218, 24];
const colors = {
  neutral: [155,155,155],
  strongerRed: [224,72,40],
  strongerBlue: [40,72,224],
  screenMatch: screen
};

// Permute the entire experiment so no primary receives a specially tailored plate.
const rows = [];
for (const [name, subject] of Object.entries(colors)) {
  for (const delta of [0, -0.12]) {
    // Positive control uses known foreground and screen swatches. It is
    // impossible to infer arbitrary foreground colors from a single plate.
    const [lo, hi] = [subject[0],subject[2]].map(decode).sort((a,b) => a-b);
    const calibrated = hi === lo ? 1 : (decode(subject[1])-lo)/(hi-lo);
    for (const method of ['default', 'balanced', 'registered']) {
      const balance = method === 'default' ? 1 : calibrated;
      const errors = [];
      for (const permutation of [[1,0,2],[0,1,2],[0,2,1]]) {
        const sample = permutation.map(i => screen[i]);
        const bytes = new Uint8Array(4*101);
        for (let j=0; j<=100; j++) {
          const alpha = j/100;
          for (const [c,i] of permutation.entries()) {
            bytes[4*j+c] = encode(alpha*decode(subject[i])+(1-alpha)*(1+delta)*decode(screen[i]));
          }
          bytes[4*j+3] = 255;
        }
        const empty = new Uint8Array(bytes.length);
        for (let i=0; i<empty.length; i+=4) empty.set(bytes.subarray(0,4), i);
        const cleanPlate = method === 'registered' ? empty : undefined;
        const result = keyScreen(bytes, {screen:sample, balance, cleanPlate});
        const error = Array.from({length:101}, (_,j) => Math.abs(result[4*j+3]-j/100));
        errors.push(error.reduce((sum,x) => sum+x,0) / error.length);
      }
      const [red,green,blue] = errors.map(v => +(100*v).toFixed(3));
      rows.push({name, delta, method, red, green, blue});
    }
  }
}
console.table(rows);
