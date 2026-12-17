___

## Version 1.2.2

### AppAmbit SDK

* **[Bugfix]** Fixed fatal JavaScript errors no longer crashing the app: the global error handler now forwards to the previously installed handler (React Native's default) after reporting the error, instead of replacing it.
* **[Bugfix]** Fixed a crash on iOS when `trackEvent`, `logError` or `logErrorMessage` received non-string property values (numbers, booleans, objects). Properties are now normalized to strings on both platforms, and `null`/`undefined` values are dropped.
* **[Bugfix]** Fixed a `NullPointerException` on Android when calling `logError` without a `classFqn`; it now defaults to `JavaScriptError`.
* **[Bugfix]** Fixed `logError` sending the error as a plain message when only a stack trace (and no exception object) was provided.
* **[Bugfix]** Fixed CMS `getList` never resolving on Android when the native request failed (for example, while offline); the promise now rejects with `CMS_GET_LIST_ERROR`.
* **[Bugfix]** Fixed database queries comparing against `null`: `where(column, null)` now generates `IS NULL` (and `!=`/`<>` generate `IS NOT NULL`) instead of `= NULL`, which never matched any row. Calling `where(column, operator, undefined)` now throws instead of building an invalid query.
* **[Bugfix]** Fixed `offset()` being ignored when used without `limit()`. `limit()` and `offset()` now require non-negative integers.
* **[Improvement]** Updated the Android native SDK to 1.2.2.
* **[Improvement]** The package now declares `react-native >= 0.76` as a peer dependency (the SDK requires the New Architecture).
* **[Improvement]** Reduced the published package size by excluding the test app from the build output.

### AppAmbit Push Notifications SDK

* **[Bugfix]** Fixed background notifications on Android being delivered twice (once to the background listener and once to the Headless JS task). Each notification is now delivered through a single path.
* **[Bugfix]** Fixed the Headless JS service acquiring a wake lock without a timeout on Android.
* **[Bugfix]** Fixed push notifications not being received in release builds with R8/ProGuard enabled; the required keep rules are now bundled with the library.
* **[Bugfix]** Debug logs are no longer printed in release builds, and notification payload values are no longer logged.
* **[Improvement]** Removed the unused `RECEIVE_BOOT_COMPLETED` permission from the Android manifest.
* **[Improvement]** Updated the native push SDKs to Android 1.2.2 and iOS `~> 1.2.0`.
* **[Improvement]** The package now declares `react-native >= 0.76` as a peer dependency.
* **[Docs]** Documented that background delivery on Android requires high-priority FCM messages when the app is killed.

---

## Version 1.2.1

### AppAmbit SDK

* **[Docs]** Updated the README with a quick start, requirements, a package/import reference table, usage guides for events, logs, breadcrumbs, remote config, CMS, Database, and Cloud Code, plus release distribution pipelines, sample apps, starter apps, MCP setup, and the REST API.

---

## Version 1.2.0

### AppAmbit SDK

* **[Feature]** Added Cloud Code support: `CloudCode.call()`/`CloudCode.callTyped()` to invoke Cloud Functions HTTP triggers with dynamic or typed responses, request cancellation, an optional JavaScript-side `timeout` in milliseconds, and structured `CloudCodeError` metadata (status code, headers, body/rawBody, request ID). A client timeout rejects with `TIMED_OUT` and best-effort cancels the native request; the native platform timeout remains independent. Requires the native SDKs' Cloud Code release (`com.appambit:appambit:1.2.0` / `AppAmbitSdk ~> 1.2.0`, already pinned).

---

## Version 1.1.1

### AppAmbit SDK

* **[Bugfix]** Fixed crashes on Android caused by lifecycle callbacks running before the SDK finished starting up.
* **[Improvement]** Updated the Android native SDK to 1.2.0.

---

## Version 1.1.0

### AppAmbit SDK

* **[Feature]** Added database client for executing SQL, running batched/transactional operations, and querying data with a fluent query builder.

---

## Version 1.0.1

### AppAmbit SDK

* **[Refactor]** Removed `clearCmsCache` and `clearAllCmsCache` APIs.Ccache management is now handled internally by the native SDK.

---

## Version 1.0.0

### AppAmbit Push Notifications SDK

* **[Breaking Change]** Removed `setNotificationCustomizerListener` — use `Android.setBackgroundListener` instead
* **[Breaking Change]** Android background notifications now require Headless JS (`AppAmbitHeadlessService`). Register `BACKGROUND_NOTIFICATION_TASK` in `index.js`
* **[Breaking Change]** `NotificationPayload` now has typed `android` and `ios` sub-objects instead of flat fields
* **[Feature]** Added `hasNotificationPermission()` for Android and iOS
* **[Feature]** Full iOS support: foreground and opened notifications (including app closed/killed state)
* **[Feature]** iOS Notification Service Extension (`AppAmbitRNNotificationService`) for rich media notifications
* **[Feature]** Expanded payload fields: `imageUrl`, `data` map, platform-specific `android`/`ios` metadata
* **[Fix]** Fixed opened notification on iOS when app is killed
* **[Fix]** Fixed offline notification queue on iOS
* **[Fix]** Notification custom data values serialized as strings to prevent bridge type errors
* **[Improvement]** Native SDKs migrated from local to remote dependencies on both platforms

---

## Version 0.3.1

### AppAmbit SDK

* **[Bugfix]** Fixed problem with `lib` folder and `js` files

## Version 0.3.0

### AppAmbit SDK

* **[Feature]** Added support for CMS (Content Management System) integration, allowing dynamic content updates and management within the app without requiring app updates. Using fluent API design for easy integration and configuration of CMS features.

## Version 0.2.0

### AppAmbit Push Notifications SDK

* **[Feature]** Added Push Notifications support for Android and iOS. This includes handling push notification permissions and receiving notifications.

### AppAmbit SDK

* **[Feature]** Added Remote Config support to AppAmbit, allowing dynamic configuration of app behavior without requiring app updates.
* **[Feature]** Added option to send breadcrumbs only on crashes to improve performance and resource efficiency.

## Version 0.1.1

### AppAmbit SDK

* **[Feature]** Auto populate session timeline with app and page lifecycle event breadcrumbs

## Version 0.1.0

### AppAmbit

* **[Feature]** Add Ambit Trail – records user navigation, app lifecycle events, network activity, and errors to provide deeper context for debugging and issue analysis
