import type { ErrorCode } from '@trybun/contracts/errors';
import { type FieldErrorCode, toFieldErrorCode } from '@trybun/contracts/problem-details';
import { ApiError } from './api-error.js';
import { NETWORK_ERROR_CODE, NetworkError } from './network-error.js';

/**
 * The error map of the Zod resolver of a form (§18.5): a field error code instead of Zod's English
 * message, the same codes the API returns, translated where the error is shown.
 */
export const FORM_ERROR_MAP = { error: toFieldErrorCode };

/**
 * The field errors of a Problem Details response for a form (§18.5): `errors[].pointer` names the
 * field (`/email` → `email`). A validation error gives the code of each field error; a rule of the
 * API (e.g. `setup.email_taken`) gives its own code at its field.
 */
export function fieldErrorsOf(
  error: ApiError,
): { field: string; code: ErrorCode | FieldErrorCode }[] {
  return error.fieldErrors.map((fieldError) => ({
    field: fieldError.pointer.replace(/^\//, '').replaceAll('/', '.'),
    code: error.code === 'request.validation_failed' ? fieldError.code : error.code,
  }));
}

/**
 * The code of a failed change for a form that keeps codes and translates them where they are shown
 * (§18.5): `form.setError('root', { message: refusalCodeOf(error) })`. A request that never reached
 * Trybun has one too, so the form asks to check the connection, as every other place does (#806);
 * `undefined` is an unexpected error.
 */
export function refusalCodeOf(error: unknown): string | undefined {
  if (error instanceof NetworkError) {
    return NETWORK_ERROR_CODE;
  }
  // The one place that takes the code of an `ApiError` itself.
  // eslint-disable-next-line no-restricted-syntax
  return error instanceof ApiError ? error.code : undefined;
}
