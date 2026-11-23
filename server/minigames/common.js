// Shared helpers for minigame modules.
//
// MINIGAME LIFECYCLE CONTRACT (all functions are pure over plain JSON state,
// so a room can be snapshotted to disk and restored mid-challenge):
//
//   id, title, tagline, scene, howTo[]           – presentation metadata
//   duration(rank)                                – seconds for the play phase
//   create(ctx) -> state | null                   – ctx: { rng, rank, level, drawQ(type), players[] }
//   publicView(state)                             – projector data (never contains the solution)
//   playerView(state, pid)                        – controller data (never contains the solution)
//   input(state, pid, data, now) -> bool          – validate + record an action
//   isDone(state, pid) -> bool                    – player has nothing left to do
//   score(state, pid) -> 0..1                     – performance; < PASS means "failed the take"
//   bonusPoints?(state, pid, score) -> number     – optional custom points
//   reveal(state) -> object                       – solution + class summary for the reveal
//   bot(state, pid, rng, skill) -> data[]         – simulated-player actions

export const PASS = 0.5;

/** 1 at the very start of the window, 0 at the end. */
export function speed(t, state) {
  const used = (t - state.startedAt) / (state.durationMs || 30000);
  return Math.max(0, Math.min(1, 1 - used));
}

const KEYS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
/** Give items opaque random keys so clients can't infer the answer from order. */
export function keyed(rng, items) {
  const keys = rng.shuffle(KEYS.split('')).slice(0, items.length);
  return items.map((item, i) => ({ key: keys[i], item, index: i }));
}

export function shuffleNotIdentity(rng, arr) {
  if (arr.length < 2) return arr.slice();
  for (let i = 0; i < 20; i++) {
    const s = rng.shuffle(arr);
    if (s.some((x, j) => x !== arr[j])) return s;
  }
  return arr.slice().reverse();
}

export const answeredCount = (state) => Object.keys(state.answers || {}).length;
