// The sand must behave like sand: thrown, scattered, and settled. It must never slide straight into place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sand } from '../../docs/js/sand.js';
import { compileField, evalField, modeCount } from '../../docs/js/modes.js';
import { FigureTracker, figureFor } from '../../docs/js/mapper.js';
import { insidePlate, PLATES } from '../../docs/js/plates.js';

function rig(shape) {
  const sand = new Sand(20000);
  sand.pour(shape);
  const tracker = new FigureTracker(shape);
  const waves = () => tracker.vibrations().map((v) => ({ field: compileField(shape, v.terms), power: v.gain * v.gain }));
  return {
    sand, tracker,
    play(freq, seconds, shake = 0.75) {
      for (let i = 0; i < Math.round(seconds * 60); i++) {
        tracker.update(freq ? figureFor(freq, null, shape) : null, 1 / 60);
        sand.step(waves(), shake, 1 / 60);
      }
    },
    order: () => sand.order(compileField(shape, tracker.terms()), 5000),
    flying: () => sand.height.subarray(0, sand.count).filter((h) => h > 0).length / sand.count,
  };
}

for (const { id } of PLATES) {
  test(`${id} plate: a new note throws the sand up, then it settles on the new lines`, () => {
    const r = rig(id);
    r.play(220, 3);
    assert.ok(r.flying() < 0.1, `sand should be calm, ${r.flying()} in the air`);
    r.play(520, 0.3);
    assert.ok(r.flying() > 0.25, `sand should be flying, ${r.flying()} in the air`);
    const early = r.order();
    r.play(520, 2.4);
    const late = r.order();
    assert.ok(late > 0.5 && late > early + 0.15, `share on lines went from ${early} to ${late}`);
    for (let i = 0; i < r.sand.count; i++) {
      const x = r.sand.pos[2 * i], y = r.sand.pos[2 * i + 1];
      assert.ok(insidePlate(id, x, y) || insidePlate(id, 0.5 + (x - 0.5) * 0.999, 0.5 + (y - 0.5) * 0.999) || insidePlate(id, 0.5 + (x - 0.5) * 1.001, 0.5 + (y - 0.5) * 1.001), `grain left the plate at ${x}, ${y}`);
    }
  });

  test(`${id} plate: slopes match the shape for every figure`, () => {
    const out = new Float32Array(3), h = 1 / 512;
    for (let idx = 0; idx < modeCount(id); idx++) for (const sign of [1, -1]) {
      const F = compileField(id, [{ idx, sign, w: 1 }]);
      let err = 0, size = 0;
      for (let i = 0; i < 200; i++) {
        const x = 0.3 + 0.4 * ((i * 0.618) % 1), y = 0.3 + 0.4 * ((i * 0.414) % 1);
        if (!insidePlate(id, x, y)) continue;
        evalField(F, x + h, y, out); const a = out[0];
        evalField(F, x - h, y, out); const b = out[0];
        evalField(F, x, y, out);
        err += Math.abs((a - b) / (2 * h) - out[1]); size += Math.abs(out[1]);
      }
      assert.ok(err < 0.08 * size + 0.5, `figure ${idx} ${sign}: ${err} of ${size}`);
    }
  });
}

test('in silence every grain lands and stays exactly where it is', () => {
  const r = rig('square');
  r.play(220, 0.5);
  r.play(null, 0.5, 0);
  assert.equal(r.flying(), 0);
  const before = r.sand.pos.slice();
  r.play(null, 0.5, 0);
  assert.deepEqual(r.sand.pos, before);
});

test('no grain ever jumps: motion between frames stays small', () => {
  const r = rig('square');
  r.play(220, 2);
  let worst = 0;
  for (let f = 0; f < 60; f++) {
    const before = r.sand.pos.slice();
    r.play(520, 1 / 60);
    for (let i = 0; i < before.length; i += 2) worst = Math.max(worst, Math.hypot(r.sand.pos[i] - before[i], r.sand.pos[i + 1] - before[i + 1]));
  }
  assert.ok(worst < 0.08, `biggest move in one frame was ${worst} of the plate`);
});
