// Lightweight typed error helpers for Edge Functions.

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

export const badRequest = (message: string, code = "bad_request") =>
  new HttpError(400, message, code);
export const unauthorized = (message = "unauthorized") =>
  new HttpError(401, message, "unauthorized");
export const forbidden = (message = "forbidden") =>
  new HttpError(403, message, "forbidden");
export const notFound = (message = "not_found") =>
  new HttpError(404, message, "not_found");
export const upstream = (message: string) =>
  new HttpError(502, message, "upstream_error");

export function errorToPayload(err: unknown): { status: number; body: { error: string; code?: string } } {
  if (err instanceof HttpError) {
    return { status: err.status, body: { error: err.message, code: err.code } };
  }
  console.error("[haark-signals] unhandled error", err);
  return { status: 500, body: { error: "internal_error" } };
}
