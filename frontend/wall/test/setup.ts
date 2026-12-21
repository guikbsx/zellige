// Chrome 67, the oldest browser targeted, has none of these (research.md, R12).
// They throw when the wall, the shared code or Lit calls them, and keep working
// for the test tools, which need them.
const OURS = /\/(wall|shared)\/src\/|node_modules\/(lit|lit-html|lit-element|@lit)\//;

function forbid(target: object, name: string) {
  const methods = target as Record<string, (...values: unknown[]) => unknown>;
  const original = methods[name];
  if (!original) return;
  Object.defineProperty(target, name, {
    configurable: true,
    writable: true,
    value: function (this: unknown, ...values: unknown[]) {
      // Line 0 is the message, line 1 this function, line 2 the caller.
      const caller = new Error().stack?.split('\n')[2] ?? '';
      if (OURS.test(caller)) throw new Error(`${name} does not exist in Chrome 67: ${caller}`);
      return original.apply(this, values);
    },
  });
}

forbid(Array.prototype, 'flat');
forbid(Array.prototype, 'flatMap');
forbid(Array.prototype, 'at');
forbid(String.prototype, 'at');
forbid(String.prototype, 'matchAll');
forbid(String.prototype, 'replaceAll');
forbid(Object, 'fromEntries');
forbid(Promise, 'allSettled');
if (typeof Element !== 'undefined') forbid(Element.prototype, 'toggleAttribute');
