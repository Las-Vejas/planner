/** Passes a value from a component to the one that replaces it in the same update, such as a scroll position. */
export function handOver<T>() {
  let kept: T | undefined;
  return {
    leave(value: T) {
      kept = value;
      // Whatever replaces it has taken the value by now.
      setTimeout(() => (kept = undefined));
    },
    take: () => kept,
  };
}
