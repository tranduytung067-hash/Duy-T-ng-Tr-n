package com.wilmar.saleupdate.widget.worker

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.wilmar.saleupdate.widget.data.ApiResult
import com.wilmar.saleupdate.widget.data.SecureStore
import com.wilmar.saleupdate.widget.data.WidgetRepository
import java.util.concurrent.TimeUnit

class WidgetSyncWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val repo = WidgetRepository(applicationContext)
        if (!repo.store.isLoggedIn()) {
            return Result.success()
        }
        return when (val res = repo.refreshSummary(forceRefresh = false)) {
            is ApiResult.Success<*> -> Result.success()
            is ApiResult.Error -> when {
                res.isUnauthorized -> Result.failure()
                res.isOffline -> Result.retry()
                else -> Result.retry()
            }
        }
    }
}

object WidgetSyncScheduler {
    private const val PERIODIC_WORK_NAME = "sale_update_widget_periodic_sync"
    private const val IMMEDIATE_WORK_NAME = "sale_update_widget_immediate_sync"

    private fun networkConstraints(): Constraints = Constraints.Builder()
        .setRequiredNetworkType(NetworkType.CONNECTED)
        .build()

    fun schedulePeriodic(context: Context, intervalMinutes: Long = 30L) {
        val safeMinutes = intervalMinutes.coerceIn(15L, 60L)
        val request = PeriodicWorkRequestBuilder<WidgetSyncWorker>(safeMinutes, TimeUnit.MINUTES)
            .setConstraints(networkConstraints())
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 5, TimeUnit.MINUTES)
            .build()

        WorkManager.getInstance(context.applicationContext).enqueueUniquePeriodicWork(
            PERIODIC_WORK_NAME,
            ExistingPeriodicWorkPolicy.UPDATE,
            request,
        )
    }

    fun enqueueImmediate(context: Context) {
        val request = OneTimeWorkRequestBuilder<WidgetSyncWorker>()
            .setConstraints(networkConstraints())
            .build()
        WorkManager.getInstance(context.applicationContext).enqueueUniqueWork(
            IMMEDIATE_WORK_NAME,
            ExistingWorkPolicy.REPLACE,
            request,
        )
    }

    fun cancel(context: Context) {
        val wm = WorkManager.getInstance(context.applicationContext)
        wm.cancelUniqueWork(PERIODIC_WORK_NAME)
        wm.cancelUniqueWork(IMMEDIATE_WORK_NAME)
    }
}

class BootCompletedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED ||
            intent.action == Intent.ACTION_MY_PACKAGE_REPLACED
        ) {
            val store = SecureStore(context)
            if (store.isLoggedIn()) {
                WidgetSyncScheduler.schedulePeriodic(context, store.syncIntervalMinutes)
                WidgetSyncScheduler.enqueueImmediate(context)
            }
        }
    }
}
