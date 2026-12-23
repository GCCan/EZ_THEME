import { afterEach, expect, it, vi } from 'vitest';
import Payment from '../src/views/shop/Payment.vue';
import { checkOrderStatus, checkoutOrder } from '@/api/shop';

vi.mock('@/api/shop', () => ({ checkOrderStatus: vi.fn(), checkoutOrder: vi.fn() }));
vi.mock('@/utils/baseConfig', () => ({ PAYMENT_CONFIG: { autoCheckPayment: true, autoCheckInterval: 5000 }, detectBrowser: () => 'Chrome' }));
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('vue-router', () => ({ useRouter: () => ({}), useRoute: () => ({}) }));
vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: key => key }) }));
vi.mock('vue', async importOriginal => ({
  ...await importOriginal(), useSSRContext: () => ({}), onMounted: vi.fn(), onBeforeUnmount: vi.fn()
}));

function setupPayment() {
  vi.stubGlobal('window', {});
  vi.useFakeTimers();
  const payment = Payment.setup();
  payment.orderDetail.value = { trade_no: 'demo', total_amount: 100, status: 0 };
  payment.selectedMethod.value = 1;
  return payment;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('waits for confirmation instead of reporting success while processing', async () => {
  const payment = setupPayment();
  checkOrderStatus.mockResolvedValueOnce({ data: 1 }).mockResolvedValueOnce({ data: 3 });
  await payment.checkPaymentStatus();
  await vi.advanceTimersByTimeAsync(2000);
  expect(payment.orderDetail.value.status).toBe(1);
  expect(payment.paymentSuccessful.value).toBe(false);
  await payment.checkPaymentStatus();
  expect(payment.paymentSuccessful.value).toBe(true);
  expect(checkoutOrder).not.toHaveBeenCalled();
});

it('shares an in-flight automatic query with a manual check', async () => {
  const payment = setupPayment();
  checkoutOrder.mockResolvedValueOnce({ type: 0, data: 'demo' });
  let finish;
  checkOrderStatus.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  await payment.processPayment();
  payment.checkPaymentStatus();
  expect(payment.loading.checking).toBe(true);
  expect(checkOrderStatus).toHaveBeenCalledTimes(1);
  finish({ data: 2 });
  await vi.advanceTimersByTimeAsync(6000);
  expect(payment.loading.checking).toBe(false);
  expect(payment.showPaymentModal.value).toBe(false);
  expect(checkOrderStatus).toHaveBeenCalledTimes(1);
  expect(checkoutOrder).toHaveBeenCalledTimes(1);
});
