import { TurboModuleRegistry, type TurboModule } from 'react-native';

export interface Spec extends TurboModule {
  start(): void;

  requestNotificationPermission(): void;
  requestNotificationPermissionWithResult(): Promise<boolean>;
  setNotificationsEnabled(enabled: boolean): void;
  isNotificationsEnabled(): Promise<boolean>;
  hasNotificationPermission(): Promise<boolean>;

  // iOS: call when the background notification async handler Promise resolves.
  // Signals iOS that background processing is complete so the system can reclaim
  // time and continue scheduling background wake-ups.
  backgroundHandlerCompleted(): void;

  // Android: tells native whether Android.setBackgroundListener is active, so a
  // background message is delivered either as a live event or as a Headless JS
  // task, never both. No-op on iOS.
  setBackgroundListenerRegistered(registered: boolean): void;

  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

export default TurboModuleRegistry.getEnforcing<Spec>(
  'AppambitPushNotifications'
);
