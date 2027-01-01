/** Loads once and shares it. What did not come is not kept: whoever needs it next asks for it again. */
export function once<T>(load: () => Promise<T>) {
  let found: Promise<T> | undefined;
  return () => (found ??= load().catch((error: unknown) => {
    found = undefined;
    throw error;
  }));
}
