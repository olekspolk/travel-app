/** What this needs of a contract schema; the app itself doesn't depend on Zod. */
type Schema<Data> = {
  safeParse(value: unknown): { success: true; data: Data } | { success: false; error: unknown };
};

/** The API's answer, checked against the contract. Throws when it breaks it. */
export function contractAnswer<Data>(schema: Schema<Data>, response: unknown): Data {
  const parsed = schema.safeParse(response);
  if (!parsed.success) {
    throw new Error('The answer breaks the contract.', { cause: parsed.error });
  }
  return parsed.data;
}
