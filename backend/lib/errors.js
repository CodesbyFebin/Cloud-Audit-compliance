export class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (msg = 'Bad request', details) => new HttpError(400, 'bad_request', msg, details);
export const unauthorized = (msg = 'Admin token required') => new HttpError(401, 'unauthorized', msg);
export const forbidden = (msg = 'Forbidden') => new HttpError(403, 'forbidden', msg);
export const notFound = (msg = 'Not found') => new HttpError(404, 'not_found', msg);
export const conflict = (msg = 'Conflict', details) => new HttpError(409, 'conflict', msg, details);
export const payloadTooLarge = (msg = 'Payload too large') => new HttpError(413, 'payload_too_large', msg);
export const unprocessable = (msg = 'Validation failed', details) => new HttpError(422, 'validation_failed', msg, details);
export const tooManyRequests = (msg = 'Too many requests') => new HttpError(429, 'rate_limited', msg);
export const serverError = (msg = 'Internal server error') => new HttpError(500, 'internal_error', msg);
