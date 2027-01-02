// Writes app/features/fixes/model/fixes.json: the closed issues that residents opened, with the place to see each fix.
// Names of those who wrote are not kept. Without a network the old file stays.
import { writeFileSync } from 'node:fs';

export interface Fix {
  date: string;
  what: string;
  /** The view of the city, as in the address bar. */
  view: string;
  issue: string;
}
interface Issue {
  title: string;
  body: string | null;
  closed_at: string | null;
  html_url: string;
  pull_request?: unknown;
}

const FILE = new URL('../../app/features/fixes/model/fixes.json', import.meta.url);
const LABEL = encodeURIComponent('от жителей');
// Anonymous: 60 requests an hour is enough for one run a week.
const API = `https://api.github.com/repos/TENEr98/tashkent_3D/issues?state=closed&labels=${LABEL}&per_page=100`;
const VIEW = /#(-?\d+(?:,-?\d+){4})(?![\d,])/;

/** Closed issues with a view in their text, newest first. */
export function fixesOf(issues: Issue[]): Fix[] {
  return issues
    .flatMap(issue => {
      const view = VIEW.exec(issue.body ?? '')?.[1];
      if (issue.pull_request || !view || !issue.closed_at) return [];
      return [{ date: issue.closed_at.slice(0, 10), what: issue.title, view, issue: issue.html_url }];
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

if (process.argv[1] === import.meta.filename) {
  const res = await fetch(API, { headers: { accept: 'application/vnd.github+json' } }).catch(() => null);
  if (!res?.ok) {
    console.log(`GitHub did not answer (${res?.status ?? 'no network'}): app/features/fixes/model/fixes.json stays as it was`);
  } else {
    const fixes = fixesOf(await res.json());
    writeFileSync(FILE, `${JSON.stringify(fixes, null, 1)}\n`);
    console.log(`${fixes.length} fixes written`);
  }
}
