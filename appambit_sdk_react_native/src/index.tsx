import Appambit from './NativeAppambitCore';
import AppambitAnalytics from './NativeAppambitAnalytics';
import AppambitCrashes from './NativeAppambitCrashes';
import AppambitRemoteConfig from './NativeAppambitRemoteConfig';
import { AppAmbitCms } from './CmsQuery';
export { AppAmbitDatabase, DbQueryBuilder, db } from './Database';
export type { DbResult, DbRow, DbStatementInput } from './Database';
export {
  CloudCode,
  CloudCodeError,
  CloudCodeErrorCode,
  CloudCodeRequest,
} from './CloudCode';
export type {
  CloudCodeHttpMethod,
  CloudCodeCallOptions,
  CloudCodeResponse,
  CloudCodeResult,
  CloudCodeErrorDetails,
} from './CloudCode';
import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import { Platform } from 'react-native';

type LogErrorParams = {
  exception?: any;
  message?: string;
  stack?: string;
  classFqn?: string;
  fileName?: string;
  lineNumber?: number;
  properties?: Record<string, string>;
};

// Native code expects string values. The public types already say so, but plain JS,
// `as any` or API data can still send numbers, booleans or null: on iOS a single
// non-string value used to abort the process. Normalize once here so both platforms
// receive the same strings, and drop null/undefined entries.
function toStringRecord(
  properties?: Record<string, unknown>
): Record<string, string> | undefined {
  if (!properties || typeof properties !== 'object') return properties as any;
  const result: Record<string, string> = {};
  for (const key of Object.keys(properties)) {
    const value = properties[key];
    if (value === undefined || value === null) continue;
    if (typeof value === 'string') {
      result[key] = value;
    } else {
      let serialized: string | undefined;
      try {
        serialized = JSON.stringify(value);
      } catch {
        serialized = undefined;
      }
      result[key] = serialized ?? String(value);
    }
  }
  return result;
}

export function registerNavigationTracking(
  navigationRef: NavigationContainerRefWithCurrent<any>
) {
  if (Platform.OS !== 'android') {
    return () => {};
  }

  let lastTrackedKey: string | null = null;
  let lastTrackedName: string | null = null;
  let isInitializing = true;

  setTimeout(() => {
    isInitializing = false;
  }, 2500);

  const onStateChange = () => {
    if (!navigationRef.isReady()) return;

    const route = navigationRef.getCurrentRoute();
    if (!route || route.key === lastTrackedKey) return;

    const currentName = route.name;
    const prevName = lastTrackedName;

    lastTrackedKey = route.key;
    lastTrackedName = currentName;

    const sendBreadcrumbs = () => {
      if (prevName) {
        addBreadcrumb(`On disappear: ${prevName}`);
      }
      addBreadcrumb(`On appear: ${currentName}`);
    };

    if (isInitializing) {
      setTimeout(sendBreadcrumbs, 3000);
    } else {
      sendBreadcrumbs();
    }
  };

  onStateChange();

  return navigationRef.addListener('state', onStateChange);
}

// Start the Appambit SDK with the provided app key

export function start(appkey: string): void {
  Appambit.start(appkey);
}

// Breadcrumbs

export function addBreadcrumb(name: string): void {
  Appambit.addBreadcrumb(name);
}

// Analytics methods

export function setUserId(userId: string): void {
  AppambitAnalytics.setUserId(userId);
}

export function setUserEmail(userEmail: string): void {
  AppambitAnalytics.setUserEmail(userEmail);
}

export function clearToken(): void {
  AppambitAnalytics.clearToken();
}

export function startSession(): void {
  AppambitAnalytics.startSession();
}

export function endSession(): void {
  AppambitAnalytics.endSession();
}

export function enableManualSession(): void {
  AppambitAnalytics.enableManualSession();
}

export function trackEvent(
  eventTitle: string,
  properties?: Record<string, string>
): void {
  AppambitAnalytics.trackEvent(eventTitle, toStringRecord(properties));
}

export function generateTestEvent(): void {
  AppambitAnalytics.generateTestEvent();
}

// Crashes methods

export function didCrashInLastSession(): Promise<boolean> {
  return AppambitCrashes.didCrashInLastSession();
}

export function generateTestCrash(): void {
  AppambitCrashes.generateTestCrash();
}

// RemoteConfig methods

export function enableConfig(): void {
  AppambitRemoteConfig.enable();
}

export function getString(key: string): string {
  return AppambitRemoteConfig.getString(key);
}

export function getBoolean(key: string): boolean {
  return AppambitRemoteConfig.getBoolean(key);
}

export function getLong(key: string): number {
  return AppambitRemoteConfig.getLong(key);
}

export function getDouble(key: string): number {
  return AppambitRemoteConfig.getDouble(key);
}

export { AppAmbitCms };

export function cms() {
  return AppAmbitCms;
}

export function logErrorMessage(
  message: string,
  properties?: Record<string, string>
): void {
  AppambitCrashes.logErrorMessage(message, toStringRecord(properties));
}

export async function logError({
  message,
  exception,
  stack,
  classFqn,
  fileName,
  lineNumber,
  properties,
}: LogErrorParams): Promise<void> {
  if (!AppambitCrashes) {
    console.warn('AppAmbitCrashes not registered');
    return;
  }

  const messageStr =
    message && message.length > 0
      ? message
      : exception
        ? exception.message || JSON.stringify(exception)
        : 'UnknownError';

  const stackStr =
    stack && stack.length > 0
      ? stack
      : exception?.stack
        ? exception.stack.toString()
        : new Error().stack?.toString();

  const payload: Record<string, any> = {};

  if (messageStr) payload.message = messageStr;
  if (stackStr) payload.stack = stackStr;
  const stringProps = toStringRecord(properties);
  if (stringProps && Object.keys(stringProps).length > 0)
    payload.properties = stringProps;
  if (classFqn) payload.classFqn = classFqn;
  if (fileName) payload.fileName = fileName;

  if (
    typeof lineNumber === 'number' &&
    !isNaN(lineNumber) &&
    isFinite(lineNumber)
  ) {
    payload.lineNumber = lineNumber;
  }

  if (Object.keys(payload).length === 0) return;

  // Only a bare message goes through logErrorMessage: anything carrying an
  // exception or a caller-supplied stack must keep its stack and classFqn.
  const hasErrorDetails = !!exception || (!!stack && stack.length > 0);

  if (!hasErrorDetails && message && message.length > 0) {
    AppambitCrashes.logErrorMessage(message, stringProps);
  } else {
    AppambitCrashes.logError(payload);
  }
}

// Chain to whatever handler was installed before us (React Native's default,
// which crashes on fatal errors in release and shows the RedBox in dev, or
// another crash reporter) instead of replacing it. The global flag keeps a
// re-evaluated module (Fast Refresh, reload) from chaining to itself.
const GLOBAL_HANDLER_FLAG = '__appambitGlobalHandlerInstalled';

if (
  typeof ErrorUtils !== 'undefined' &&
  !(globalThis as any)[GLOBAL_HANDLER_FLAG]
) {
  (globalThis as any)[GLOBAL_HANDLER_FLAG] = true;
  const previousHandler = ErrorUtils.getGlobalHandler();

  ErrorUtils.setGlobalHandler((error, isFatal) => {
    try {
      logError({
        exception: error,
        stack: error?.stack,
        classFqn: error?.constructor?.name || 'Error',
        properties: { isFatal: String(!!isFatal) },
      }).catch(() => {});
    } catch {
      // Reporting must never stop the original handler from running.
    }
    previousHandler?.(error, isFatal);
  });
}
