package com.wilmar.saleupdate.widget.data

import android.content.Context
import androidx.glance.appwidget.updateAll
import com.wilmar.saleupdate.widget.widget.SaleUpdateWidget
import com.wilmar.saleupdate.widget.worker.WidgetSyncScheduler

class WidgetRepository(private val context: Context) {
    val store = SecureStore(context)
    private val api = WidgetApiClient()

    suspend fun login(serverUrl: String, email: String, password: String): ApiResult<WidgetSummary> {
        store.serverUrl = serverUrl
        return when (val auth = api.login(store.serverUrl, email, password)) {
            is ApiResult.Error -> auth
            is ApiResult.Success -> {
                val (token, user) = auth.data
                store.saveSession(token, user)
                WidgetSyncScheduler.schedulePeriodic(context, store.syncIntervalMinutes)
                refreshSummary(forceRefresh = true)
            }
        }
    }

    suspend fun pairWithCode(serverUrl: String, code: String): ApiResult<WidgetSummary> {
        store.serverUrl = serverUrl
        return when (val auth = api.exchangePairingCode(store.serverUrl, code)) {
            is ApiResult.Error -> auth
            is ApiResult.Success -> {
                val (token, user) = auth.data
                store.saveSession(token, user)
                WidgetSyncScheduler.schedulePeriodic(context, store.syncIntervalMinutes)
                refreshSummary(forceRefresh = true)
            }
        }
    }

    suspend fun refreshSummary(forceRefresh: Boolean = false): ApiResult<WidgetSummary> {
        val token = store.bearerToken ?: run {
            SaleUpdateWidget().updateAll(context)
            return ApiResult.Error(401, "Chưa đăng nhập.", isUnauthorized = true)
        }

        val employeeFilter = if (store.isSupervisor) store.selectedEmployee else null
        return when (val res = api.fetchSummary(store.serverUrl, token, employeeFilter, forceRefresh)) {
            is ApiResult.Success -> {
                val (rawJson, summary) = res.data
                store.cachedSummaryJson = rawJson
                store.lastError = null
                store.lastSyncEpochMs = System.currentTimeMillis()
                SaleUpdateWidget().updateAll(context)
                ApiResult.Success(summary)
            }
            is ApiResult.Error -> {
                if (res.isUnauthorized) {
                    // Immediately revoke local session & wipe stale user data
                    store.clearSession()
                    WidgetSyncScheduler.cancel(context)
                } else {
                    store.lastError = res.message
                }
                SaleUpdateWidget().updateAll(context)
                res
            }
        }
    }

    suspend fun switchEmployee(employeeName: String): ApiResult<WidgetSummary> {
        if (!store.isSupervisor) {
            return ApiResult.Error(403, "Tài khoản nhân viên chỉ xem dữ liệu cá nhân.")
        }
        store.selectedEmployee = employeeName
        return refreshSummary(forceRefresh = false)
    }

    suspend fun logout() {
        val token = store.bearerToken
        val server = store.serverUrl
        // Clear local state first for instant privacy protection
        store.clearSession()
        WidgetSyncScheduler.cancel(context)
        SaleUpdateWidget().updateAll(context)
        if (!token.isNullOrBlank()) {
            api.logout(server, token)
        }
    }

    fun getCachedSummary(): WidgetSummary? =
        store.cachedSummaryJson?.let { WidgetSummary.fromJson(it) }
}
