jest.mock('../NativeAppambitPushNotifications', () => ({
  __esModule: true,
  default: new Proxy({}, { get: (t: any, k) => (t[k] ??= jest.fn()) }),
}));

const mockListeners: Record<string, (payload: any) => void> = {};
const mockRemove = jest.fn();

jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  NativeEventEmitter: jest.fn().mockImplementation(() => ({
    addListener: (event: string, cb: (payload: any) => void) => {
      mockListeners[event] = cb;
      return { remove: mockRemove };
    },
  })),
}));

const Native = require('../NativeAppambitPushNotifications').default;
const Push = require('../index');

const EVENT_BACKGROUND = 'AppAmbit_onBackgroundNotification';
const flush = () => new Promise((resolve) => setImmediate(resolve));

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Android.setBackgroundListener', () => {
  it('tells native a listener is registered, and unregistered on unsubscribe', () => {
    const unsubscribe = Push.Android.setBackgroundListener(async () => {});
    expect(Native.setBackgroundListenerRegistered).toHaveBeenLastCalledWith(
      true
    );

    unsubscribe();
    expect(Native.setBackgroundListenerRegistered).toHaveBeenLastCalledWith(
      false
    );
  });

  it('a stale unsubscribe does not remove a newer listener', () => {
    const first = Push.Android.setBackgroundListener(async () => {});
    Push.Android.setBackgroundListener(async () => {});
    jest.clearAllMocks();

    first();

    expect(Native.setBackgroundListenerRegistered).not.toHaveBeenCalled();
  });

  it('accepts a callback that is not async', async () => {
    const callback = jest.fn();
    Push.Android.setBackgroundListener(callback);

    expect(() =>
      mockListeners[EVENT_BACKGROUND]!({ title: 't' })
    ).not.toThrow();
    await flush();

    expect(callback).toHaveBeenCalledWith({ title: 't' });
    expect(Native.backgroundHandlerCompleted).toHaveBeenCalledTimes(1);
  });

  it('signals completion even when the callback throws synchronously', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    Push.Android.setBackgroundListener(() => {
      throw new Error('boom');
    });

    mockListeners[EVENT_BACKGROUND]!({});
    await flush();

    expect(Native.backgroundHandlerCompleted).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
