import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import NotFound from '../src/views/errors/NotFound.vue';

const router = { currentRoute: { value: {} }, push: vi.fn() };
let unmount;
vi.mock('vue-router', () => ({ useRouter: () => router }));
vi.mock('@/components/common/DomainAuthAlert.vue', () => ({ default: {} }));
vi.mock('vue', async importOriginal => ({
  ...await importOriginal(),
  useSSRContext: () => ({}),
  onMounted: fn => fn(),
  onBeforeUnmount: fn => { unmount = fn; }
}));

beforeEach(() => {
  vi.useFakeTimers();
  router.currentRoute.value = { name: 'NotFound' };
  NotFound.setup();
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

it('keeps the five-second redirect on a standalone 404', () => {
  vi.advanceTimersByTime(5000);
  expect(router.push).toHaveBeenCalledWith('/login');
});

it('cancels the redirect on unmount', () => {
  unmount();
  expect(vi.getTimerCount()).toBe(0);
  vi.advanceTimersByTime(6000);
  expect(router.push).not.toHaveBeenCalled();
});

it('does not interrupt a payment route during the exit transition', () => {
  vi.advanceTimersByTime(4980);
  router.currentRoute.value = { name: 'Payment' };
  vi.advanceTimersByTime(100);
  expect(router.push).not.toHaveBeenCalled();
});
