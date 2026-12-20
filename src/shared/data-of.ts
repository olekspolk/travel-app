/** A mutation's data; undefined if it failed, which the screen shows from the mutation's own state. */
export const dataOf = <Data>(fulfilled: Promise<{ data: Data }>): Promise<Data | undefined> =>
  fulfilled.then(
    ({ data }) => data,
    () => undefined,
  );
