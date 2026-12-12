/** Ids of a Mantine form field: the input itself, and the div around it with its label. */
export const fieldIds = (id: string) => ({
  id,
  attributes: { root: { id: `${id}-field` } },
});
