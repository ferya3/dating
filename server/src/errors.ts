/** An expected failure. `message` is Persian and shown to the user as is. */
export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export const notFound = () => new ApiError(404, 'not_found', 'پیدا نشد.');
export const badInput = (m: string) => new ApiError(400, 'invalid', m);
