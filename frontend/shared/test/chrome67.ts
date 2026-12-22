// Chrome 67, the oldest browser targeted, has none of these (research.md, R12). They throw
// when the code that must run there, or Lit under it, calls them, and keep working for the
// test tools, which need them.
export const CHROME_67_METHODS = [
  [Array.prototype, 'flat'],
  [Array.prototype, 'flatMap'],
  [Array.prototype, 'at'],
  [String.prototype, 'at'],
  [String.prototype, 'matchAll'],
  [String.prototype, 'replaceAll'],
  [Object, 'fromEntries'],
  [Promise, 'allSettled'],
] as const;

/** `ours` tells, from the line of a stack, whether the caller is code held to Chrome 67. */
export function forbidChrome67Methods(ours: RegExp) {
  const forbid = (target: object, name: string) => {
    const methods = target as Record<string, (...values: unknown[]) => unknown>;
    const original = methods[name];
    if (!original) return;
    Object.defineProperty(target, name, {
      configurable: true,
      writable: true,
      value: function (this: unknown, ...values: unknown[]) {
        // Line 0 is the message, line 1 this function, line 2 the caller.
        const caller = new Error().stack?.split('\n')[2] ?? '';
        if (ours.test(caller)) throw new Error(`${name} does not exist in Chrome 67: ${caller}`);
        return original.apply(this, values);
      },
    });
  };
  for (const [target, name] of CHROME_67_METHODS) forbid(target, name);
  if (typeof Element !== 'undefined') forbid(Element.prototype, 'toggleAttribute');
}
