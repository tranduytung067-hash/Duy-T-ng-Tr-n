package com.wilmar.saleupdate.widget.data

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.wilmar.saleupdate.widget.BuildConfig

/**
 * Hardware-backed secure storage via Android Keystore & EncryptedSharedPreferences.
 * Stores ONLY the revocable Bearer session token, user scope metadata, and last cached summary.
 * Passwords are NEVER persisted on device.
 */
class SecureStore(context: Context) {

    private val prefs: SharedPreferences = createEncryptedPrefs(context.applicationContext)

    private fun createEncryptedPrefs(appContext: Context): SharedPreferences {
        return try {
            val masterKey = MasterKey.Builder(appContext)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            EncryptedSharedPreferences.create(
                appContext,
                PREFS_NAME,
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        } catch (_: Exception) {
            // Recreate encrypted store if keystore key was invalidated after OS restore
            appContext.deleteSharedPreferences(PREFS_NAME)
            val masterKey = MasterKey.Builder(appContext)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            EncryptedSharedPreferences.create(
                appContext,
                PREFS_NAME,
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        }
    }

    var serverUrl: String
        get() = prefs.getString(KEY_SERVER_URL, BuildConfig.DEFAULT_SERVER_URL)
            ?.trim()
            ?.takeIf { it.startsWith("https://") }
            ?: BuildConfig.DEFAULT_SERVER_URL
        set(value) {
            val clean = value.trim().trimEnd('/')
            if (clean.startsWith("https://")) {
                prefs.edit().putString(KEY_SERVER_URL, clean).apply()
            }
        }

    var bearerToken: String?
        get() = prefs.getString(KEY_TOKEN, null)?.takeIf { it.isNotBlank() }
        private set(value) {
            prefs.edit().putString(KEY_TOKEN, value).apply()
        }

    var userEmail: String?
        get() = prefs.getString(KEY_USER_EMAIL, null)
        private set(value) {
            prefs.edit().putString(KEY_USER_EMAIL, value).apply()
        }

    var userDisplayName: String?
        get() = prefs.getString(KEY_USER_NAME, null)
        private set(value) {
            prefs.edit().putString(KEY_USER_NAME, value).apply()
        }

    var userRole: String?
        get() = prefs.getString(KEY_USER_ROLE, null)
        private set(value) {
            prefs.edit().putString(KEY_USER_ROLE, value).apply()
        }

    var isSupervisor: Boolean
        get() = prefs.getBoolean(KEY_IS_SUPERVISOR, false)
        private set(value) {
            prefs.edit().putBoolean(KEY_IS_SUPERVISOR, value).apply()
        }

    var selectedEmployee: String
        get() = prefs.getString(KEY_SELECTED_EMP, "Tất cả") ?: "Tất cả"
        set(value) {
            prefs.edit().putString(KEY_SELECTED_EMP, value).apply()
        }

    var syncIntervalMinutes: Long
        get() = prefs.getLong(KEY_SYNC_MINUTES, 30L).coerceIn(15L, 60L)
        set(value) {
            prefs.edit().putLong(KEY_SYNC_MINUTES, value.coerceIn(15L, 60L)).apply()
        }

    var cachedSummaryJson: String?
        get() = prefs.getString(KEY_CACHED_SUMMARY, null)
        set(value) {
            prefs.edit().putString(KEY_CACHED_SUMMARY, value).apply()
        }

    var lastError: String?
        get() = prefs.getString(KEY_LAST_ERROR, null)
        set(value) {
            prefs.edit().putString(KEY_LAST_ERROR, value).apply()
        }

    var lastSyncEpochMs: Long
        get() = prefs.getLong(KEY_LAST_SYNC_MS, 0L)
        set(value) {
            prefs.edit().putLong(KEY_LAST_SYNC_MS, value).apply()
        }

    fun isLoggedIn(): Boolean = !bearerToken.isNullOrBlank()

    /**
     * Persists a new session. If switching accounts, wipes all previously cached KPI data first
     * so one user's data can never leak to another user on the same device.
     */
    fun saveSession(token: String, user: WidgetUser) {
        val previousEmail = userEmail
        val switchingAccount = previousEmail != null && !previousEmail.equals(user.email, ignoreCase = true)
        val editor = prefs.edit()
        if (switchingAccount) {
            editor.remove(KEY_CACHED_SUMMARY)
            editor.remove(KEY_LAST_ERROR)
            editor.remove(KEY_LAST_SYNC_MS)
        }
        editor.putString(KEY_TOKEN, token)
        editor.putString(KEY_USER_EMAIL, user.email)
        editor.putString(KEY_USER_NAME, user.displayName)
        editor.putString(KEY_USER_ROLE, user.role)
        editor.putBoolean(KEY_IS_SUPERVISOR, user.isSupervisor)
        editor.putString(
            KEY_SELECTED_EMP,
            if (user.isSupervisor) "Tất cả" else user.mappedEmployee
        )
        editor.apply()
    }

    /**
     * Wipes token and all cached business data immediately on logout or 401 expiration.
     */
    fun clearSession() {
        prefs.edit()
            .remove(KEY_TOKEN)
            .remove(KEY_USER_EMAIL)
            .remove(KEY_USER_NAME)
            .remove(KEY_USER_ROLE)
            .remove(KEY_IS_SUPERVISOR)
            .remove(KEY_SELECTED_EMP)
            .remove(KEY_CACHED_SUMMARY)
            .remove(KEY_LAST_ERROR)
            .remove(KEY_LAST_SYNC_MS)
            .apply()
    }

    companion object {
        private const val PREFS_NAME = "sale_update_widget_secure_prefs"
        private const val KEY_SERVER_URL = "server_url"
        private const val KEY_TOKEN = "bearer_token"
        private const val KEY_USER_EMAIL = "user_email"
        private const val KEY_USER_NAME = "user_name"
        private const val KEY_USER_ROLE = "user_role"
        private const val KEY_IS_SUPERVISOR = "is_supervisor"
        private const val KEY_SELECTED_EMP = "selected_employee"
        private const val KEY_SYNC_MINUTES = "sync_interval_minutes"
        private const val KEY_CACHED_SUMMARY = "cached_summary_json"
        private const val KEY_LAST_ERROR = "last_error"
        private const val KEY_LAST_SYNC_MS = "last_sync_ms"
    }
}
