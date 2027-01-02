/** "#site=2568" opens one building site; any other hash is a view or nothing. */
export const siteOfHash = (hash: string) => {
  const id = /^#site=(\d+)$/.exec(hash)?.[1];
  return id ? Number(id) : null;
};
