/** Where the facts of a card come from, and when that was last compared. */
export const Sources = ({ urls, checked }: { urls: string[]; checked?: string }) => (
  <p>
    {urls.length > 1 ? 'Источники' : 'Источник'}: {urls.map((url, i) => <span key={url}>{i > 0 && ', '}<a href={url} target="_blank" rel="noreferrer">{new URL(url).hostname.replace('www.', '')}</a></span>)}
    {checked && `. Проверено ${new Date(checked).toLocaleDateString('ru', { day: 'numeric', month: 'long', year: 'numeric' })}`}
  </p>
);
