import { parseAst } from 'vite';

interface Node { type: string; start: number; end: number; [key: string]: unknown }
const ROOTS: Record<number, string> = {
  2: '\nfunction $root2(x, y) { return Math.sqrt(x * x + y * y); }',
  3: '\nfunction $root3(x, y, z) { return Math.sqrt(x * x + y * y + z * z); }',
};
const isNode = (v: unknown): v is Node => !!v && typeof (v as Node).type === 'string';

/**
 * We like to write `const [x, z] = [a + 1, b + 1]`, and a browser makes a list for every such line and throws it away at once. In code that runs
 * thousands of times a frame that was half of all the garbage of the city. Here these lines become plain variables. Everything is still counted in the
 * same order, so nothing changes but the lists.
 * `Math.hypot` becomes a plain root: the browsers' own one is ten times slower, as it takes any number of sides and guards against numbers that no
 * distance in a city reaches.
 */
export function plain(code: string): string {
  if (!/\]\s*=\s*\[|Math\.hypot\(/.test(code)) return code;
  const sides = new Set<number>();
  const edits: { start: number; end: number; text(): string }[] = [];
  /** The text of a node with all that has been changed inside of it. */
  const text = ({ start, end }: Node) => {
    let out = '', at = start;
    for (const e of edits.filter(e => e.start >= start && e.end <= end && !edits.some(o => o !== e && o.start >= start && o.end <= end && o.start <= e.start && o.end >= e.end)).sort((a, b) => a.start - b.start)) {
      out += code.slice(at, e.start) + e.text();
      at = e.end;
    }
    return out + code.slice(at, end);
  };
  /** Both sides one by one; null when they do not match or when something else is meant. */
  const pairs = (left: unknown, right: unknown, kinds: string[]) => {
    if (!isNode(left) || !isNode(right) || left.type !== 'ArrayPattern' || right.type !== 'ArrayExpression') return null;
    const [to, from] = [left.elements as (Node | null)[], right.elements as (Node | null)[]];
    if (!to.length || to.length !== from.length || !to.every(e => e && kinds.includes(e.type)) || !from.every(e => e && e.type !== 'SpreadElement')) return null;
    return to.map((e, i) => [e!, from[i]!] as const);
  };
  const walk = (node: Node) => {
    if (node.type === 'VariableDeclarator' && node.init) {
      const all = pairs(node.id, node.init, ['Identifier']);
      if (all && !(node as { old?: boolean }).old) edits.push({ start: node.start, end: node.end, text: () => all.map(([to, from]) => `${text(to)} = ${text(from)}`).join(', ') });
    }
    if (node.type === 'ExpressionStatement') {
      const { type, operator, left, right } = node.expression as Node, all = type === 'AssignmentExpression' && operator === '=' ? pairs(left, right, ['Identifier', 'MemberExpression']) : null;
      // First everything is counted and only then written down, as in an exchange of two places.
      if (all) edits.push({ start: node.start, end: node.end, text: () => `{ const ${all.map(([, from], i) => `$${i}$ = ${text(from)}`).join(', ')}; ${all.map(([to], i) => `${text(to)} = $${i}$`).join('; ')}; }` });
    }
    if (node.type === 'CallExpression') {
      const callee = node.callee as Node, all = node.arguments as Node[];
      if (callee.type === 'MemberExpression' && code.slice(callee.start, callee.end) === 'Math.hypot' && (all.length === 2 || all.length === 3) && !all.some(a => a.type === 'SpreadElement')) {
        sides.add(all.length);
        edits.push({ start: callee.start, end: callee.end, text: () => `$root${all.length}` });
      }
    }
    // A name given by `var` may have been there before.
    if (node.type === 'VariableDeclaration' && node.kind === 'var') for (const d of node.declarations as Node[]) (d as { old?: boolean }).old = true;
    for (const value of Object.values(node)) for (const child of Array.isArray(value) ? value : [value]) if (isNode(child)) walk(child);
  };
  const tree = parseAst(code) as unknown as Node;
  walk(tree);
  return edits.length ? text({ ...tree, start: 0, end: code.length }) + [...sides].map(n => ROOTS[n]).join('') : code;
}
