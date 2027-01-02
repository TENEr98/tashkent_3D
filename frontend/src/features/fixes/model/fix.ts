/** One line of fixes.json, which tools/site/fixes.ts writes. */
export interface Fix {
  date: string;
  what: string;
  /** The view of the city, as in the address bar. */
  view: string;
  issue: string;
}
