// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requestHandler } from '@tanstack/react-start/server';
const mocks = vi.hoisted(() => ({ sync: vi.fn() }));
vi.mock('./utmify.server', () => ({ syncUtmifyOrder: mocks.sync }));
import { finishPixTracking } from './pix-tracking.server';

const gate = () => { let release!: () => void; const promise = new Promise<void>(resolve => { release = resolve; }); return { promise, release }; };
const handler = (id: string) => (request: Request) => Promise.resolve(requestHandler(async () => new Response(await finishPixTracking(id)))(request, undefined));
beforeEach(async () => { await import('./utmify.server'); mocks.sync.mockReset().mockResolvedValue(true); });

describe('Pix analytics lifetime', () => {
  it('responds before slow analytics finish, while retaining the task on the actual request context', async () => {
    const hold = gate(), tasks: Promise<unknown>[] = [];
    mocks.sync.mockImplementation(() => hold.promise);
    const req = Object.assign(new Request('https://store.test/pix'), { waitUntil: vi.fn((task: Promise<unknown>) => tasks.push(task)) });
    const response = await handler('order-a')(req);
    expect(await response.text()).toBe('background'); expect(tasks).toHaveLength(1);
    await vi.waitFor(() => expect(mocks.sync).toHaveBeenCalledWith('order-a'));
    const finished = vi.fn(); tasks[0]!.then(finished); await Promise.resolve(); expect(finished).not.toHaveBeenCalled();
    hold.release(); await tasks[0]; expect(mocks.sync).toHaveBeenCalledTimes(1);
  });
  it('keeps synchronous delivery when the runtime has no lifetime extension', async () => {
    const hold = gate(), returned = vi.fn(); mocks.sync.mockImplementation(() => hold.promise);
    const result = handler('order-b')(new Request('https://store.test/pix')).then(returned);
    await vi.waitFor(() => expect(mocks.sync).toHaveBeenCalledWith('order-b')); expect(returned).not.toHaveBeenCalled();
    hold.release(); await result; expect(await returned.mock.calls[0]![0].text()).toBe('inline');
  });
  it('a failed registration waits for the same job rather than sending twice', async () => {
    const hold = gate(); mocks.sync.mockImplementation(() => hold.promise);
    const req = Object.assign(new Request('https://store.test/pix'), { waitUntil: () => { throw new Error('runtime unavailable'); } });
    const result = handler('order-c')(req);
    await vi.waitFor(() => expect(mocks.sync).toHaveBeenCalledTimes(1)); hold.release(); expect(await (await result).text()).toBe('inline'); expect(mocks.sync).toHaveBeenCalledTimes(1);
  });
  it('analytics rejection cannot reject the retained task or invalidate the response', async () => {
    mocks.sync.mockRejectedValue(new Error('fixture-failure')); const tasks: Promise<unknown>[] = [];
    const req = Object.assign(new Request('https://store.test/pix'), { waitUntil: (task: Promise<unknown>) => tasks.push(task) });
    expect(await (await handler('order-d')(req)).text()).toBe('background'); await expect(tasks[0]).resolves.toBeUndefined();
  });
  it('concurrent requests retain their own tasks without sharing a runtime context', async () => {
    const a: Promise<unknown>[] = [], b: Promise<unknown>[] = [];
    const make = (tasks: Promise<unknown>[]) => Object.assign(new Request('https://store.test/pix'), { waitUntil: (task: Promise<unknown>) => tasks.push(task) });
    await Promise.all([handler('order-e')(make(a)), handler('order-f')(make(b))]); expect(a).toHaveLength(1); expect(b).toHaveLength(1); expect(a[0]).not.toBe(b[0]); await Promise.all([...a,...b]); expect(mocks.sync.mock.calls.map(([id]) => id).sort()).toEqual(['order-e','order-f']);
  });
});
