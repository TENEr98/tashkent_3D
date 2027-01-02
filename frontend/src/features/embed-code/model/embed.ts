/** The code a site pastes to show one view of the city. The attribute is escaped: a view is text from an address bar. */
const attribute = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function embedCode(site: string, view: string, width: number, height: number) {
  return `<iframe src="${attribute(`${site}/?embed#${view}`)}" width="${width}" height="${height}" title="Живой Ташкент: трёхмерная модель города" loading="lazy" allow="fullscreen"></iframe>`;
}
