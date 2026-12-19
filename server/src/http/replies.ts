import type { ApiError } from '@contrail/contract';
import type { Response } from 'express';

/** Answers 204 with no body. */
export function empty(response: Response) {
  response.status(204);
}

/** Sets the status of a failure and gives its body, for a handler to return. */
export function failed(response: Response, status: number, error: ApiError) {
  response.status(status);
  return error;
}

export const invalid = (response: Response, field: string) =>
  failed(response, 400, { error: 'invalid-request', field });

export const notFound = (response: Response) => failed(response, 404, { error: 'not-found' });

/** The first part of a request that failed its schema, as a field name for a 400. */
export function fieldOf(issues: { path: PropertyKey[] }[], whole: string) {
  const path = issues[0]?.path ?? [];
  return path.length > 0 ? path.map(String).join('.') : whole;
}
