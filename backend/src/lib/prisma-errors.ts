/** Returns the Prisma error code (e.g. "P2002") if `error` looks like a Prisma known-request error. */
export function prismaErrorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string') {
    return error.code;
  }
  return undefined;
}
