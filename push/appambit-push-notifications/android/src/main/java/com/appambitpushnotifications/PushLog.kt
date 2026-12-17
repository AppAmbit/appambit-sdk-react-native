package com.appambitpushnotifications

import android.util.Log

/**
 * Debug-only logging. Push payloads (titles, bodies, data) can carry personal data and
 * logcat is readable on rooted devices and through bug reports, so verbose logs are
 * compiled in only for debug builds of the host app. Warnings and errors still log.
 */
internal object PushLog {
    fun d(tag: String, message: String) {
        if (BuildConfig.DEBUG) Log.d(tag, message)
    }
}
