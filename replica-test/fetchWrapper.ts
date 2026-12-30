/**
 * fetch wrapper with exponential backoff retry logic
 *
 * Usage:
 *   import { fetchWithRetry } from './fetchWrapper';
 *   const response = await fetchWithRetry('/api/data', { method: 'GET' });
 *   const json = await response.json();
 *
 * The function retries on network errors and HTTP 5xx statuses.
 * Exponential backoff base delay is 1 second, with optional jitter.
 */

export interface RetryOptions {
  /** Maximum number of retry attempts (default 3) */
  maxRetries?: number;
  /** Base delay in milliseconds between retries (default 1000) */
  baseDelay?: number;
  /** If true, adds random jitter to the delay to avoid thundering herd */
  jitter?: boolean;
}

/**
 * Wraps `fetch` with retry and exponential backoff.
 *
 * @param input - URL or RequestInfo
 * @param init - RequestInit optional
 * @param options - RetryOptions optional
 * @returns Promise resolving to the Response object
 */
export async function fetchWithRetry(
  input: RequestInfo,
  init?: RequestInit,
  options?: RetryOptions
): Promise<Response> {
  const maxRetries = options?.maxRetries ?? 3;
  const baseDelay = options?.baseDelay ?? 1000;
  let attempt = 0;

  while (true) {
    try {
      const response = await fetch(input, init);

      // Consider server errors (5xx) as retryable
      if (response.status >= 500 && attempt < maxRetries) {
        await delay(baseDelay, attempt, options?.jitter);
        attempt++;
        continue;
      }

      // If not ok but not a server error, just return the response
      return response;
    } catch (err) {
      // Network errors or other fetch rejections
      const networkError = err instanceof TypeError && /fetch/i.test((err as any).message);
      if (networkError && attempt < maxRetries) {
        await delay(baseDelay, attempt, options?.jitter);
        attempt++;
        continue;
      }
      // Re-throw the original error if we've exhausted retries or it's not retryable
      throw err;
    }
  }
}

/**
 * Helper to compute delay with exponential backoff and optional jitter.
 */
function delay(baseDelay: number, attempt: number, jitter: boolean): Promise<void> {
  const exponent = Math.pow(2, attempt);
  const delayMs = baseDelay * exponent;
  const jitterMs = jitter ? Math.random() * 1000 : 0; // random up to 1 s
  const total = delayMs + jitterMs;
  return new Promise(resolve => setTimeout(resolve, total));
}
