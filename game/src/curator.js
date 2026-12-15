// Curator Wren, keeper of the Twinlight Atelier. She watches every click and remembers:
// total misses, hints begged, finds made and scenes cleared follow the player across the
// whole sitting, and her lines quote those numbers back. All lines are original to this
// game; pickLine chooses by event and memory, never at random, so she sounds deliberate.

export function createCuratorMemory() {
  return { misses: 0, hints: 0, finds: 0, scenesCleared: 0, bestStreak: 0 };
}

const LINES = {
  welcome: [
    'Two pictures, one liar. Find every difference, detective.',
    'The twins are hung. Somewhere, paint is lying to you.',
  ],
  find: [
    'There. The frame itself flinched.',
    'Sharp eyes. The forgery is losing its nerve.',
    'Catalogued. I shall pretend I saw it first.',
    'Yes — that one never belonged.',
  ],
  streak: [
    'A streak! The gallery holds its breath.',
    'Relentless. Even the dust is impressed.',
    'You hunt like the paintings owe you money.',
  ],
  miss: [
    'That spot is innocent. The wall sends its regards.',
    'No. But boldly wrong is still a kind of style.',
    'The painting you accused has an alibi.',
  ],
  hint: [
    'A nudge, then. Do not tell the other curators.',
    'Look where my lantern trembles.',
  ],
  lastOne: [
    'One difference left. It knows. It is sweating.',
    'The final lie is always the quietest.',
  ],
  win: [
    'Every lie found. The twins may hang in peace.',
    'A clean wall and a cleaner conscience.',
  ],
  loseTime: [
    'The clock wins this hanging. Rematch?',
    'Time, the rudest curator of all.',
  ],
  loseMistakes: [
    'Three false accusations. The frames demand a recess.',
    'The innocent spots have formed a union.',
  ],
  zen: [
    'No clock here. Breathe, then look again.',
    'Zen rules: the differences wait for you.',
  ],
  rush: [
    'Sixty seconds. Run, detective, run.',
    'The rush bell rings. Eyes up!',
  ],
};

/**
 * The line Wren says for `event`, given her memory of the sitting so far. Misses and
 * hints past the first few get quoted by number — she remembers every single one.
 */
export function curatorLine(event, memory, detail) {
  if (event === 'miss' && memory.misses >= 3) {
    const quoted = [
      `That is miss number ${memory.misses}, detective. The pickles remember.`,
      `Miss ${memory.misses}. I keep a ledger, you know.`,
      `${memory.misses} false accusations. The frames gossip about you.`,
    ];
    return quoted[memory.misses % quoted.length];
  }
  if (event === 'hint' && memory.hints >= 2) {
    return `Hint number ${memory.hints}. My lantern grows weary, but so be it.`;
  }
  if (event === 'find' && memory.finds > 0 && memory.finds % 10 === 0) {
    return `${memory.finds} differences catalogued this sitting. A proper haul.`;
  }
  if (event === 'win' && memory.scenesCleared >= 2) {
    return `${memory.scenesCleared} scenes cleared under my roof. The twins fear you now.`;
  }
  const pool = LINES[event] || LINES.welcome;
  const index = Math.abs((detail || 0) + memory.finds + memory.misses) % pool.length;
  return pool[index];
}

/** Her verdict on a finished scene, from stars and how the hunt actually went. */
export function curatorVerdict(stars, mistakes, hintsUsed) {
  if (stars === 3) return 'Flawless hanging. I shall tell the other curators it was my idea.';
  if (stars === 2) return mistakes === 0
    ? 'Clean work. The hint lantern barely woke.'
    : 'Fine hunting. A smudge or two, nothing the varnish cannot hide.';
  if (hintsUsed >= 2) return 'Found, with my lantern doing heavy lifting. Still counts.';
  return 'Every lie found, eventually. The twins are rehung; so are you.';
}
