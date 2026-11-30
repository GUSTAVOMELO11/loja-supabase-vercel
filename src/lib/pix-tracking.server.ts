import { getRequest } from '@tanstack/react-start/server';
import { syncUtmifyOrder } from './utmify.server';

type LifetimeRequest = Request & { waitUntil?: (task: Promise<unknown>) => void };

/** Keep analytics alive after the response only when the request's runtime supports it. */
export async function finishPixTracking(orderId: string): Promise<'background' | 'inline'> {
  let request: LifetimeRequest | undefined;
  try { request = getRequest() as LifetimeRequest; } catch { /* Jobs/tests without a request retain synchronous delivery. */ }
  const task = (async () => {
    const started = Date.now();
    try {
      await syncUtmifyOrder(orderId);
    } catch { /* Analytics failures never invalidate a persisted Pix. */ }
    console.info('[pix] tracking_complete', { order_id: orderId, utmify_ms: Date.now() - started });
  })();
  if (typeof request?.waitUntil === 'function') {
    try { request.waitUntil(task); return 'background'; }
    catch { /* If registration fails, await the same task, never start a second delivery. */ }
  }
  await task;
  return 'inline';
}
