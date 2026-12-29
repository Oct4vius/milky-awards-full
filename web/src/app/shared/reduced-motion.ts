/** Whether this person asked their device for less motion. */
export function prefersReducedMotion(): boolean {
  // Optional because the test browser does not have it.
  return !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
