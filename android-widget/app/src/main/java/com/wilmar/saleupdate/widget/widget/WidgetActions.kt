package com.wilmar.saleupdate.widget.widget

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.glance.GlanceId
import androidx.glance.action.ActionParameters
import androidx.glance.action.actionParametersOf
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.action.actionRunCallback
import com.wilmar.saleupdate.widget.data.WidgetRepository
import com.wilmar.saleupdate.widget.worker.WidgetSyncScheduler

val DeepLinkUrlKey = ActionParameters.Key<String>("deep_link_url")

class RefreshWidgetAction : ActionCallback {
    override suspend fun onAction(
        context: Context,
        glanceId: GlanceId,
        parameters: ActionParameters,
    ) {
        val repo = WidgetRepository(context)
        if (!repo.store.isLoggedIn()) return
        // Trigger immediate WorkManager refresh (plus direct try for instant feedback)
        WidgetSyncScheduler.enqueueImmediate(context)
        repo.refreshSummary(forceRefresh = true)
    }
}

class OpenPwaAction : ActionCallback {
    override suspend fun onAction(
        context: Context,
        glanceId: GlanceId,
        parameters: ActionParameters,
    ) {
        val url = parameters[DeepLinkUrlKey]
            ?.takeIf { it.startsWith("https://") }
            ?: return
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { context.startActivity(intent) }
    }
}

fun refreshCallback() = actionRunCallback<RefreshWidgetAction>()

fun openPwaCallback(url: String) = actionRunCallback<OpenPwaAction>(
    actionParametersOf(DeepLinkUrlKey to url)
)
