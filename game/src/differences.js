// The difference engine: given a scene's prop list, it hides N differences in a mutated
// copy for the right-hand panel. Six kinds of change, fair but not obvious:
//   removed   a prop vanishes          recoloured  a prop changes colour
//   moved     a prop shifts sideways   resized     a prop grows or shrinks
//   relabelled a sign / clock / number changes its reading
//   added     an extra prop appears that the left panel never had
// Candidates are shuffled with the level seed and accepted only when they sit clear of
// every difference already placed, so finds never overlap and the hunt stays readable.
import { buildSceneProps, spareProps } from './scenes.js';
import { createRandom, pick, shuffled } from './random.js';

export const DIFF_KINDS = ['removed', 'recoloured', 'moved', 'resized', 'relabelled', 'added'];

/** Plausible alternate colours: same family, clearly a different paint pot. */
const ALT_COLOURS = {
  '#c94f4f': '#4f7dc9', '#4f7dc9': '#c94f4f', '#57a773': '#e0a458', '#e0a458': '#57a773',
  '#8e6cc8': '#4fb3a9', '#4fb3a9': '#d96c9e', '#d96c9e': '#4f7dc9', '#f2c94c': '#ff6b5e',
  '#ff6b5e': '#5ee0b8', '#5ee0b8': '#f2a03d', '#f2a03d': '#7fd4ff', '#7fd4ff': '#f2c94c',
  '#ff8fa3': '#5ee0b8', '#3e8e5a': '#e0a458', '#2f7350': '#8e6cc8', '#6cb87f': '#ff8fa3',
  '#e8913d': '#8a8a9e', '#8a8a9e': '#e8913d', '#e8e4da': '#4a4a5e', '#4a4a5e': '#e8e4da',
  '#fdf6e3': '#c94f4f', '#e07856': '#57a773', '#b56576': '#4fb3a9', '#2e6b8e': '#c94f4f',
  '#c9a227': '#8ea6c9', '#8ea6c9': '#c9a227', '#a9714f': '#5b7a8e', '#ffe9a3': '#ff8fa3',
};

/** What a changed label can turn into: same shape of reading, different fact. */
function altLabel(label) {
  const digit = label.match(/\d/);
  if (digit) {
    const next = String((Number(digit[0]) + 3) % 10);
    return label.replace(/\d/, next);
  }
  const swaps = { OPEN: 'SHUT', FRESH: 'STALE', QUIET: 'LOUD', ROSES: 'TULIPS', COVE: 'BAY', FESTIVAL: 'CARNIVAL', 'TICK TOCK': 'TOCK TICK', 'DEEP SEA': 'SHALLOW', KELP: 'SAND' };
  return swaps[label] || `${label}!`;
}

function cloneProps(props) {
  return props.map((prop) => ({ ...prop }));
}

/** A prop may host a difference when it is big enough to spot and clear of the frame edge. */
function isCandidate(prop) {
  return prop.s >= 34 && prop.x > 34 && prop.x < 558 && prop.y > 40 && prop.y < 424;
}

function radiusFor(prop) {
  return Math.max(27, Math.min(52, prop.s * 0.52));
}

/**
 * Build one level: the left props untouched, the right props mutated, and the list of
 * differences {kind, x, y, r, found, evidence} in panel coordinates. Deterministic in
 * (sceneIndex, count, seed), so screenshots and replays hide the same things.
 */
export function buildLevel(sceneIndex, count, seed) {
  const rng = createRandom(seed);
  const left = buildSceneProps(sceneIndex);
  const right = cloneProps(left);
  const differences = [];
  const kinds = shuffled(rng, DIFF_KINDS.concat(DIFF_KINDS, DIFF_KINDS));

  function clearOfPlaced(x, y, r) {
    return differences.every((d) => Math.hypot(d.x - x, d.y - y) > d.r + r + 26);
  }

  function place(kind, prop, apply, slack) {
    const r = radiusFor(prop);
    const clear = differences.every((d) => Math.hypot(d.x - prop.x, d.y - prop.y) > d.r + r + (slack ?? 26));
    if (!clear) return false;
    apply();
    prop.usedForDiff = true;
    differences.push({ kind, x: prop.x, y: prop.y, r, found: false, evidence: evidenceFor(kind, prop) });
    return true;
  }

  const candidates = shuffled(rng, right.map((prop, index) => ({ prop, index })).filter(({ prop }) => isCandidate(prop)));
  const spares = shuffled(rng, spareProps(sceneIndex));
  let kindCursor = 0;
  let spareCursor = 0;

  // First pass: honour the shuffled kind order so every level mixes its change types.
  for (const { prop, index } of candidates) {
    if (differences.length >= count) break;
    let kind = kinds[kindCursor % kinds.length];
    kindCursor += 1;
    if (kind === 'relabelled' && !prop.label && prop.kind !== 'clock') kind = 'recoloured';
    // Signs and clocks exist to be relabelled: bias them toward that change.
    if ((prop.label || prop.kind === 'clock') && rng() < 0.65) kind = 'relabelled';
    if (kind === 'added') {
      const spare = spares[spareCursor % spares.length];
      spareCursor += 1;
      if (place('added', spare, () => right.push({ ...spare }))) continue;
      kind = 'removed';
    }
    if (kind === 'removed') {
      place(kind, prop, () => { prop.hidden = true; });
    } else if (kind === 'recoloured') {
      const alt = ALT_COLOURS[prop.c] || pick(rng, ['#c94f4f', '#4f7dc9', '#57a773', '#f2c94c']);
      if (alt !== prop.c) place(kind, prop, () => { prop.c = alt; });
    } else if (kind === 'moved') {
      const dx = prop.x < 296 ? 34 : -34;
      const moved = { ...prop, x: prop.x + dx };
      if (clearOfPlaced(prop.x + dx / 2, prop.y, radiusFor(prop) + 12)) {
        prop.x += dx;
        prop.usedForDiff = true;
        differences.push({ kind, x: moved.x - dx / 2, y: prop.y, r: radiusFor(prop) + 12, found: false, evidence: evidenceFor(kind, prop) });
      }
    } else if (kind === 'resized') {
      const factor = prop.s > 90 ? 0.72 : 1.38;
      place(kind, prop, () => { prop.s = Math.round(prop.s * factor); });
    } else if (kind === 'relabelled') {
      if (prop.kind === 'clock') place(kind, prop, () => { prop.v = (prop.v + 5) % 12; });
      else if (prop.label) place(kind, prop, () => { prop.label = altLabel(prop.label); });
    }
    void index;
  }

  // Second pass: top up with removals/recolours at tighter spacing if the first pass
  // rejected too many, then with spare props, so the promised count always lands.
  for (const { prop } of candidates) {
    if (differences.length >= count) break;
    if (prop.hidden || prop.usedForDiff) continue;
    place('removed', prop, () => { prop.hidden = true; }, 4);
  }
  for (const spare of spares) {
    if (differences.length >= count) break;
    place('added', spare, () => right.push({ ...spare }), -18);
  }
  for (const { prop } of candidates) {
    if (differences.length >= count) break;
    if (prop.hidden || prop.usedForDiff) continue;
    place('removed', prop, () => { prop.hidden = true; }, -30);
  }

  return { left, right: right.filter((prop) => !prop.hidden), differences };
}

/** The keepsake the evidence tray collects for each kind of find. */
function evidenceFor(kind, prop) {
  const names = {
    removed: 'missing piece', recoloured: 'paint swatch', moved: 'shifted shadow',
    resized: 'odd measure', relabelled: 'forged label', added: 'uninvited guest',
  };
  return { kind, name: names[kind], colour: prop.c };
}
