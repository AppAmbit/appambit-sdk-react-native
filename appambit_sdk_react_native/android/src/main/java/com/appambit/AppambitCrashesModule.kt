package com.appambit

import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.ReadableMapKeySetIterator
import com.facebook.react.bridge.ReadableMap as RNReadableMap
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactMethod

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.annotations.ReactModule
import com.appambit.sdk.Crashes
@ReactModule(name = AppambitCrashesModule.NAME)
class AppambitCrashesModule(reactContext: ReactApplicationContext) :
  NativeAppambitCrashesSpec(reactContext) {

  override fun getName(): String {
    return NAME
  }

  @ReactMethod
  override fun didCrashInLastSession(promise: Promise) {
    try {
        val crashed = Crashes.didCrashInLastSession()
        promise.resolve(crashed)
    } catch (e: Exception) {
        promise.reject("DID_CRASH_ERROR", e)
    }
  }

  override fun generateTestCrash() {
    Thread {
      Crashes.generateTestCrash()
    }.start()
  }

  override fun logErrorMessage(message: String, properties: ReadableMap?) {

    val props: MutableMap<String, String> = properties?.toHashMap()
      ?.mapValues { it.value.toString() }
      ?.toMutableMap() ?: mutableMapOf()

    Crashes.logError(message, props)
  }

  override fun logError(errorMap: ReadableMap) {
    val map = errorMap.toHashMap()

    val message = map["message"]?.toString() ?: "Unknown error"
    val stack = map["stack"]?.toString()
    // StackTraceElement requires a non-null declaring class: a JS error without
    // a constructor name (or a direct logError call that omits classFqn) would
    // otherwise throw a NullPointerException out of this bridge method.
    val classFqn = map["classFqn"]?.toString()?.takeIf { it.isNotBlank() }
      ?: DEFAULT_CLASS_FQN
    val fileName = map["fileName"]?.toString()

    val lineNumber = try {
      when (val lineNum = map["lineNumber"]) {
        is Number -> lineNum.toInt()
        is String -> lineNum.toIntOrNull()
        else -> null
      }
    } catch (e: Exception) {
      null
    }

    val properties: Map<String, String> =
      ((map["properties"] as? Map<*, *>)?.map { (k, v) ->
        k.toString() to v.toString()
      }?.toMap()) ?: emptyMap()

    val finalProperties = properties.toMutableMap()

    val exception = Exception(message)

    if (!stack.isNullOrEmpty()) {
      val stackTraceElements: Array<StackTraceElement> = stack.lines().map { line ->
        StackTraceElement(
          classFqn,
          line,
          fileName,
          lineNumber ?: 0
        )
      }.toTypedArray()

      exception.stackTrace = stackTraceElements
    }
    Crashes.logError(exception, finalProperties.toMap())
  }

  companion object {
    const val NAME = "AppAmbitCrashes"
    private const val DEFAULT_CLASS_FQN = "JavaScriptError"
  }
}
