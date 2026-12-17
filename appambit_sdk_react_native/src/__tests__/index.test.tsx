const nativeProxy = () => ({
  __esModule: true,
  default: new Proxy({}, { get: (t: any, k) => (t[k] ??= jest.fn()) }),
});

jest.mock('../NativeAppambitCore', () => nativeProxy());
jest.mock('../NativeAppambitAnalytics', () => nativeProxy());
jest.mock('../NativeAppambitCrashes', () => nativeProxy());
jest.mock('../NativeAppambitRemoteConfig', () => nativeProxy());
jest.mock('../NativeAppambitCms', () => nativeProxy());
jest.mock('../NativeAppambitCloudCode', () => nativeProxy());
jest.mock('../NativeAppambitDatabase', () => nativeProxy());

type Handler = (error: any, isFatal?: boolean) => void;

let installed: Handler | undefined;
let previousHandler: jest.Mock;
let Crashes: any;
let Analytics: any;
let sdk: any;
let logError: (params: any) => Promise<void>;

function loadSdk() {
  installed = undefined;
  previousHandler = jest.fn();
  (global as any).ErrorUtils = {
    setGlobalHandler: (h: Handler) => {
      installed = h;
    },
    getGlobalHandler: () => installed,
  };
  // Simulates React Native's default handler (or another crash reporter)
  // being installed before appambit is imported.
  (global as any).ErrorUtils.setGlobalHandler(previousHandler);
  delete (globalThis as any).__appambitGlobalHandlerInstalled;

  jest.isolateModules(() => {
    Crashes = require('../NativeAppambitCrashes').default;
    Analytics = require('../NativeAppambitAnalytics').default;
    sdk = require('../index');
    logError = sdk.logError;
  });
}

beforeEach(() => {
  loadSdk();
});

describe('global error handler', () => {
  it('chains to the previously installed handler, forwarding isFatal', () => {
    expect(installed).not.toBe(previousHandler);
    const err = new Error('boom');

    installed!(err, true);

    expect(previousHandler).toHaveBeenCalledWith(err, true);
  });

  it('reports uncaught errors with their stack and class name', () => {
    const err = new TypeError('undefined is not a function');

    installed!(err, false);

    expect(Crashes.logErrorMessage).not.toHaveBeenCalled();
    const payload = Crashes.logError.mock.calls[0][0];
    expect(payload.message).toBe('undefined is not a function');
    expect(payload.stack).toBe(err.stack);
    expect(payload.classFqn).toBe('TypeError');
    expect(payload.properties).toEqual({ isFatal: 'false' });
  });

  it('falls back to a class name for thrown non-Error values', () => {
    installed!(Object.create(null), true);

    expect(Crashes.logError.mock.calls[0][0].classFqn).toBe('Error');
    expect(previousHandler).toHaveBeenCalled();
  });

  it('still runs the previous handler when reporting throws', () => {
    Crashes.logError.mockImplementation(() => {
      throw new Error('bridge down');
    });

    expect(() => installed!(new Error('boom'), true)).not.toThrow();
    expect(previousHandler).toHaveBeenCalled();
  });

  it('does not chain to itself when the module is evaluated again', () => {
    const first = installed;
    jest.isolateModules(() => {
      require('../index');
    });

    expect(installed).toBe(first);
  });
});

describe('logError', () => {
  it('uses logErrorMessage for a bare message', async () => {
    await logError({ message: 'just text', properties: { a: '1' } });

    expect(Crashes.logErrorMessage).toHaveBeenCalledWith('just text', {
      a: '1',
    });
    expect(Crashes.logError).not.toHaveBeenCalled();
  });

  it('keeps the stack when a message comes with an exception', async () => {
    const err = new Error('inner');

    await logError({ message: 'outer', exception: err });

    expect(Crashes.logErrorMessage).not.toHaveBeenCalled();
    const payload = Crashes.logError.mock.calls[0][0];
    expect(payload.message).toBe('outer');
    expect(payload.stack).toBe(err.stack);
  });
});

describe('property normalization', () => {
  it('turns non-string values into strings and drops null/undefined', () => {
    sdk.trackEvent('purchase', {
      amount: 9.99,
      premium: true,
      plan: null,
      coupon: undefined,
      meta: { a: 1 },
      name: 'x',
    });

    expect(Analytics.trackEvent).toHaveBeenLastCalledWith('purchase', {
      amount: '9.99',
      premium: 'true',
      meta: '{"a":1}',
      name: 'x',
    });
  });

  it('normalizes logErrorMessage and logError properties too', async () => {
    sdk.logErrorMessage('m', { code: 404 });
    expect(Crashes.logErrorMessage).toHaveBeenLastCalledWith('m', {
      code: '404',
    });

    await logError({ exception: new Error('x'), properties: { n: 1 } });
    expect(Crashes.logError.mock.calls[0][0].properties).toEqual({ n: '1' });
  });
});

describe('db query builder', () => {
  let Db: any;
  let db: any;

  beforeEach(() => {
    jest.isolateModules(() => {
      Db = require('../NativeAppambitDatabase').default;
      db = require('../index').db;
    });
    Db.execute.mockResolvedValue({ columns: [], rows: [] });
  });

  const lastCall = () =>
    Db.execute.mock.calls[Db.execute.mock.calls.length - 1];

  it('where(col, op, undefined) throws instead of using the operator as the value', () => {
    const maybe: string | undefined = undefined;
    expect(() => db().from('users').where('name', '=', maybe)).toThrow(
      /undefined/
    );
  });

  it('where(col, value) still binds a parameter', async () => {
    await db().from('users').where('name', 'ana').get();
    expect(lastCall()).toEqual([
      'SELECT * FROM "users" WHERE "name" = ?',
      ['ana'],
    ]);
  });

  it('where(col, null) becomes IS NULL and != null becomes IS NOT NULL', async () => {
    await db().from('t').where('deleted_at', null).where('a', '!=', null).get();
    expect(lastCall()).toEqual([
      'SELECT * FROM "t" WHERE "deleted_at" IS NULL AND "a" IS NOT NULL',
      [],
    ]);
  });

  it('offset() without limit() emits LIMIT -1 so SQLite accepts it', async () => {
    await db().from('users').offset(20).get();
    expect(lastCall()[0]).toBe('SELECT * FROM "users" LIMIT -1 OFFSET 20');
  });

  it('limit() and offset() reject non-integers', () => {
    expect(() => db().from('users').limit(1.5)).toThrow();
    expect(() => db().from('users').offset(-1)).toThrow();
  });
});
