/**
 * Result type pattern for better error handling
 * Inspired by Rust's Result<T, E> type
 */

/**
 * Result type that represents either success (Ok) or failure (Err)
 */
export type Result<T, E = Error> = Ok<T> | Err<E>;

/**
 * Success variant of Result
 */
export class Ok<T> {
  readonly success = true as const;

  constructor(public readonly value: T) {}

  /**
   * Map the value if this is an Ok variant
   */
  map<U>(fn: (value: T) => U): Result<U, never> {
    return ok(fn(this.value));
  }

  /**
   * Map the error if this is an Err variant (no-op for Ok)
   */
  mapErr<F>(_fn: (error: never) => F): Result<T, F> {
    return this as unknown as Result<T, F>;
  }

  /**
   * Chain another Result operation
   */
  andThen<U, E>(fn: (value: T) => Result<U, E>): Result<U, E> {
    return fn(this.value);
  }

  /**
   * Unwrap the value, throwing if this is an Err
   */
  unwrap(): T {
    return this.value;
  }

  /**
   * Unwrap the value or return a default
   */
  unwrapOr(_default: T): T {
    return this.value;
  }

  /**
   * Unwrap the value or compute a default
   */
  unwrapOrElse(_fn: () => T): T {
    return this.value;
  }
}

/**
 * Error variant of Result
 */
export class Err<E> {
  readonly success = false as const;

  constructor(public readonly error: E) {}

  /**
   * Map the value if this is an Ok variant (no-op for Err)
   */
  map<U>(_fn: (value: never) => U): Result<U, E> {
    return this as unknown as Result<U, E>;
  }

  /**
   * Map the error if this is an Err variant
   */
  mapErr<F>(fn: (error: E) => F): Result<never, F> {
    return err(fn(this.error));
  }

  /**
   * Chain another Result operation (no-op for Err)
   */
  andThen<U, F>(_fn: (value: never) => Result<U, F>): Result<U, F> {
    return this as unknown as Result<U, F>;
  }

  /**
   * Unwrap the value, throwing if this is an Err
   */
  unwrap(): never {
    throw this.error;
  }

  /**
   * Unwrap the value or return a default
   */
  unwrapOr<T>(defaultValue: T): T {
    return defaultValue;
  }

  /**
   * Unwrap the value or compute a default
   */
  unwrapOrElse<T>(fn: () => T): T {
    return fn();
  }
}

/**
 * Create an Ok result
 */
export function ok<T>(value: T): Ok<T> {
  return new Ok(value);
}

/**
 * Create an Err result
 */
export function err<E>(error: E): Err<E> {
  return new Err(error);
}

/**
 * Check if a Result is Ok
 */
export function isOk<T, E>(result: Result<T, E>): result is Ok<T> {
  return result.success;
}

/**
 * Check if a Result is Err
 */
export function isErr<T, E>(result: Result<T, E>): result is Err<E> {
  return !result.success;
}

/**
 * Wrap a promise that may throw into a Result
 */
export async function fromPromise<T, E = Error>(
  promise: Promise<T>
): Promise<Result<T, E>> {
  try {
    const value = await promise;
    return ok(value);
  } catch (error) {
    return err(error as E);
  }
}

/**
 * Wrap a function that may throw into a Result
 */
export function fromThrowable<T, E = Error>(
  fn: () => T
): Result<T, E> {
  try {
    const value = fn();
    return ok(value);
  } catch (error) {
    return err(error as E);
  }
}

/**
 * Unwrap all Results in an array, collecting errors
 */
export function all<T, E>(
  results: Result<T, E>[]
): Result<T[], E[]> {
  const values: T[] = [];
  const errors: E[] = [];

  for (const result of results) {
    if (isOk(result)) {
      values.push(result.value);
    } else {
      errors.push(result.error);
    }
  }

  if (errors.length > 0) {
    return err(errors);
  }

  return ok(values);
}

/**
 * Unwrap the first Ok result, or return all errors
 */
export function any<T, E>(
  results: Result<T, E>[]
): Result<T, E[]> {
  const errors: E[] = [];

  for (const result of results) {
    if (isOk(result)) {
      return ok(result.value);
    } else {
      errors.push(result.error);
    }
  }

  return err(errors);
}

