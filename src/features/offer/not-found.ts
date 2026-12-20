export const NOT_FOUND = 404;

/** For `validateStatus`: something the API doesn't know is an answer, not a failure. */
export const okOrNotFound = ({ ok, status }: Response): boolean => ok || status === NOT_FOUND;
