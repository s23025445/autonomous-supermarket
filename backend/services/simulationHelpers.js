// A seed makes a run repeatable. The same seed gives the same shopping pattern.
export function rng(seed) {
  let state = seed >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

// Popular products and shopping missions should come up more often.
export function pickWeighted(items, getWeight, random) {
  const total = items.reduce((n, x) => n + getWeight(x), 0);
  let draw = random() * total;
  for (const item of items) {
    draw -= getWeight(item);
    if (draw < 0) return item;
  }
  return items.at(-1);
}

export const scalar = (x) => Math.round(x * 100) / 100;
