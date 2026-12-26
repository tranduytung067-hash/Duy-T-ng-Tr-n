package com.wilmar.saleupdate.widget.widget

import android.content.Context
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import com.wilmar.saleupdate.widget.data.SecureStore
import com.wilmar.saleupdate.widget.worker.WidgetSyncScheduler

class SaleUpdateWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = SaleUpdateWidget()

    override fun onEnabled(context: Context) {
        super.onEnabled(context)
        val store = SecureStore(context)
        if (store.isLoggedIn()) {
            WidgetSyncScheduler.schedulePeriodic(context, store.syncIntervalMinutes)
            WidgetSyncScheduler.enqueueImmediate(context)
        }
    }

    override fun onDisabled(context: Context) {
        super.onDisabled(context)
        // Cancel background jobs when the user removes the last widget from Home Screen
        WidgetSyncScheduler.cancel(context)
    }
}
