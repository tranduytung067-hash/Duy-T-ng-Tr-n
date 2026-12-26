package com.wilmar.saleupdate.widget.widget

import android.content.Context
import android.content.Intent
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.LinearProgressIndicator
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.color.ColorProvider
import androidx.glance.unit.ColorProvider as GlanceColorProvider
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.width
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import com.wilmar.saleupdate.widget.data.SecureStore
import com.wilmar.saleupdate.widget.data.WidgetSummary
import com.wilmar.saleupdate.widget.ui.MainActivity
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class SaleUpdateWidget : GlanceAppWidget() {

    override val sizeMode: SizeMode = SizeMode.Responsive(
        setOf(
            DpSize(200.dp, 130.dp),
            DpSize(260.dp, 190.dp),
            DpSize(320.dp, 260.dp),
        )
    )

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val store = SecureStore(context)
        val isLoggedIn = store.isLoggedIn()
        val summary = store.cachedSummaryJson?.let { WidgetSummary.fromJson(it) }
        val lastError = store.lastError
        val lastSyncMs = store.lastSyncEpochMs

        provideContent {
            WidgetRoot(
                context = context,
                isLoggedIn = isLoggedIn,
                summary = summary,
                lastError = lastError,
                lastSyncMs = lastSyncMs,
            )
        }
    }
}

private object WidgetColors {
    val bg = ColorProvider(day = Color(0xFFFFFFFF), night = Color(0xFF0F172A))
    val card = ColorProvider(day = Color(0xFFF8FAFC), night = Color(0xFF1E293B))
    val headerBg = ColorProvider(day = Color(0xFF064E48), night = Color(0xFF043B37))
    val brandGreen = ColorProvider(day = Color(0xFF078D68), night = Color(0xFF34D399))
    val track = ColorProvider(day = Color(0xFFE2E8F0), night = Color(0xFF334155))
    val textPrimary = ColorProvider(day = Color(0xFF0F172A), night = Color(0xFFF8FAFC))
    val textSecondary = ColorProvider(day = Color(0xFF64748B), night = Color(0xFF94A3B8))
    val headerText = ColorProvider(day = Color(0xFFFFFFFF), night = Color(0xFFFFFFFF))
    val headerSub = ColorProvider(day = Color(0xFFA7F3D0), night = Color(0xFF6EE7B7))
    val positive = ColorProvider(day = Color(0xFF047857), night = Color(0xFF34D399))
    val danger = ColorProvider(day = Color(0xFFDC2626), night = Color(0xFFF87171))
    val warnBg = ColorProvider(day = Color(0xFFFFFBEB), night = Color(0xFF451A03))
    val warnText = ColorProvider(day = Color(0xFF92400E), night = Color(0xFFFCD34D))
}

@Composable
private fun WidgetRoot(
    context: Context,
    isLoggedIn: Boolean,
    summary: WidgetSummary?,
    lastError: String?,
    lastSyncMs: Long,
) {
    val openAppIntent = Intent(context, MainActivity::class.java).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }

    Column(
        modifier = GlanceModifier
            .fillMaxSize()
            .background(WidgetColors.bg)
            .cornerRadius(16.dp)
            .padding(0.dp)
    ) {
        // Header Bar
        Row(
            modifier = GlanceModifier
                .fillMaxWidth()
                .background(WidgetColors.headerBg)
                .padding(horizontal = 12.dp, vertical = 9.dp)
                .clickable(
                    if (summary != null) openPwaCallback(summary.deepLinks.trangChu)
                    else actionStartActivity(openAppIntent)
                ),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = GlanceModifier.defaultWeight()) {
                Text(
                    text = "SALE UPDATE • TỔNG QUAN",
                    style = TextStyle(
                        color = WidgetColors.headerText,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                    ),
                    maxLines = 1,
                )
                val subtitle = when {
                    !isLoggedIn -> "Chưa đăng nhập"
                    summary != null -> {
                        val scope = if (summary.user.isSupervisor) summary.selectedEmployee else summary.user.displayName
                        "$scope • Ngày ${summary.dataDate}"
                    }
                    else -> "Đang chuẩn bị dữ liệu..."
                }
                Text(
                    text = subtitle,
                    style = TextStyle(
                        color = WidgetColors.headerSub,
                        fontSize = 9.5.sp,
                    ),
                    maxLines = 1,
                )
            }
            if (isLoggedIn) {
                Box(
                    modifier = GlanceModifier
                        .cornerRadius(8.dp)
                        .background(ColorProvider(day = Color(0xFF0A6960), night = Color(0xFF0A5C55)))
                        .padding(horizontal = 8.dp, vertical = 5.dp)
                        .clickable(refreshCallback()),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = "↻",
                        style = TextStyle(
                            color = WidgetColors.headerText,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                        ),
                    )
                }
            }
        }

        // Body
        if (!isLoggedIn) {
            Column(
                modifier = GlanceModifier
                    .fillMaxSize()
                    .padding(14.dp)
                    .clickable(actionStartActivity(openAppIntent)),
                verticalAlignment = Alignment.CenterVertically,
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    text = "Chưa kết nối tài khoản",
                    style = TextStyle(
                        color = WidgetColors.textPrimary,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                    ),
                )
                Spacer(modifier = GlanceModifier.height(4.dp))
                Text(
                    text = "Chạm để đăng nhập hoặc ghép nối từ ứng dụng Sale Update.",
                    style = TextStyle(color = WidgetColors.textSecondary, fontSize = 11.sp),
                )
                Spacer(modifier = GlanceModifier.height(10.dp))
                Box(
                    modifier = GlanceModifier
                        .cornerRadius(8.dp)
                        .background(WidgetColors.brandGreen)
                        .padding(horizontal = 14.dp, vertical = 7.dp),
                ) {
                    Text(
                        text = "Đăng nhập ngay",
                        style = TextStyle(
                            color = WidgetColors.headerText,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                        ),
                    )
                }
            }
        } else if (summary == null) {
            Column(
                modifier = GlanceModifier
                    .fillMaxSize()
                    .padding(14.dp)
                    .clickable(refreshCallback()),
                verticalAlignment = Alignment.CenterVertically,
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    text = if (lastError != null) "Chưa thể tải dữ liệu" else "Đang đồng bộ...",
                    style = TextStyle(
                        color = WidgetColors.textPrimary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                    ),
                )
                if (lastError != null) {
                    Spacer(modifier = GlanceModifier.height(4.dp))
                    Text(
                        text = lastError,
                        style = TextStyle(color = WidgetColors.textSecondary, fontSize = 10.sp),
                        maxLines = 2,
                    )
                }
                Spacer(modifier = GlanceModifier.height(8.dp))
                Text(
                    text = "Chạm để thử lại",
                    style = TextStyle(
                        color = WidgetColors.brandGreen,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Medium,
                    ),
                )
            }
        } else {
            val timeStr = if (lastSyncMs > 0L) {
                SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(lastSyncMs))
            } else {
                "--:--"
            }

            Column(
                modifier = GlanceModifier
                    .fillMaxSize()
                    .padding(horizontal = 10.dp, vertical = 8.dp),
            ) {
                if (lastError != null) {
                    Row(
                        modifier = GlanceModifier
                            .fillMaxWidth()
                            .background(WidgetColors.warnBg)
                            .cornerRadius(6.dp)
                            .padding(horizontal = 7.dp, vertical = 3.dp),
                    ) {
                        Text(
                            text = "Ngoại tuyến • Hiển thị dữ liệu cũ ($timeStr)",
                            style = TextStyle(color = WidgetColors.warnText, fontSize = 9.sp),
                            maxLines = 1,
                        )
                    }
                    Spacer(modifier = GlanceModifier.height(5.dp))
                }

                // 1. Primary Sales KPI Card (clickable -> Số Bán)
                Column(
                    modifier = GlanceModifier
                        .fillMaxWidth()
                        .background(WidgetColors.card)
                        .cornerRadius(10.dp)
                        .padding(horizontal = 10.dp, vertical = 7.dp)
                        .clickable(openPwaCallback(summary.deepLinks.doanhSo)),
                ) {
                    Row(
                        modifier = GlanceModifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = "DOANH SỐ • ${summary.cycle.name.uppercase()}",
                            style = TextStyle(
                                color = WidgetColors.textSecondary,
                                fontSize = 9.5.sp,
                                fontWeight = FontWeight.Bold,
                            ),
                            modifier = GlanceModifier.defaultWeight(),
                            maxLines = 1,
                        )
                        Text(
                            text = "${formatPct(summary.sales.completionRate)}%",
                            style = TextStyle(
                                color = if (summary.sales.isOverachieved) WidgetColors.positive else WidgetColors.brandGreen,
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold,
                            ),
                        )
                    }

                    Spacer(modifier = GlanceModifier.height(3.dp))
                    LinearProgressIndicator(
                        progress = (summary.sales.completionRate / 100.0).toFloat().coerceIn(0f, 1f),
                        modifier = GlanceModifier.fillMaxWidth().height(5.dp),
                        color = if (summary.sales.isOverachieved) WidgetColors.positive else WidgetColors.brandGreen,
                        backgroundColor = WidgetColors.track,
                    )
                    Spacer(modifier = GlanceModifier.height(5.dp))

                    Row(modifier = GlanceModifier.fillMaxWidth()) {
                        MetricPair(
                            label = "Thực hiện",
                            value = compactVnd(summary.sales.totalActual),
                            valueColor = WidgetColors.brandGreen,
                            modifier = GlanceModifier.defaultWeight(),
                        )
                        MetricPair(
                            label = "Mục tiêu",
                            value = compactVnd(summary.sales.totalTarget),
                            valueColor = WidgetColors.textPrimary,
                            modifier = GlanceModifier.defaultWeight(),
                        )
                        MetricPair(
                            label = if (summary.sales.isOverachieved) "Vượt" else "Còn thiếu",
                            value = (if (summary.sales.isOverachieved) "+" else "-") +
                                compactVnd(
                                    if (summary.sales.isOverachieved) summary.sales.difference
                                    else summary.sales.deficit
                                ),
                            valueColor = if (summary.sales.isOverachieved) WidgetColors.positive else WidgetColors.danger,
                            modifier = GlanceModifier.defaultWeight(),
                        )
                    }
                }

                Spacer(modifier = GlanceModifier.height(6.dp))

                // 2. Sectors + Activation + Display + Competition compact grid
                Row(modifier = GlanceModifier.fillMaxWidth()) {
                    SmallStatTile(
                        title = "Ngành đạt tiến độ",
                        main = "${summary.sectors.onPaceCount}/${summary.sectors.totalCount}",
                        sub = "Chu kỳ ${summary.cycle.percentage}% • Còn ${summary.cycle.remainingWorkDays} ngày",
                        deepLink = summary.deepLinks.doanhSo,
                        modifier = GlanceModifier.defaultWeight(),
                    )
                    Spacer(modifier = GlanceModifier.width(6.dp))
                    SmallStatTile(
                        title = "Kích hoạt",
                        main = "3N ${formatPct(summary.activation.k3.percentage)}% • 4N ${formatPct(summary.activation.k4.percentage)}%",
                        sub = if (summary.activation.khChuan.visible) {
                            "KH chuẩn: ${formatPct(summary.activation.khChuan.percentage)}%"
                        } else {
                            "3N: ${summary.activation.k3.actual.toInt()}/${summary.activation.k3.target.toInt()}"
                        },
                        deepLink = summary.deepLinks.kichHoat,
                        modifier = GlanceModifier.defaultWeight(),
                    )
                }

                Spacer(modifier = GlanceModifier.height(6.dp))

                Row(modifier = GlanceModifier.fillMaxWidth()) {
                    SmallStatTile(
                        title = "Trưng bày",
                        main = "CTTB ${formatPct(summary.display.rate)}%",
                        sub = "Tự nhiên: ${formatPct(summary.naturalDisplay.rate)}% • 0 ảnh: ${(summary.display.totalNoPhotos + summary.naturalDisplay.totalNoPhotos).toInt()}",
                        deepLink = summary.deepLinks.trungBay,
                        modifier = GlanceModifier.defaultWeight(),
                    )
                    Spacer(modifier = GlanceModifier.width(6.dp))
                    val compMain = if (summary.user.isSupervisor) {
                        "${summary.competition.activeCount} CT đang chạy"
                    } else {
                        "Đạt ${summary.competition.employeeCompletedCount}/${summary.competition.activeCount} CT"
                    }
                    val compSub = if (summary.user.isSupervisor) {
                        "Thưởng: ${compactVnd(summary.competition.grandTotalBonus.toDouble())}"
                    } else {
                        "Thưởng: ${compactVnd(summary.competition.employeeTotalBonus.toDouble())}"
                    }
                    SmallStatTile(
                        title = "Thi đua",
                        main = compMain,
                        sub = compSub,
                        deepLink = summary.deepLinks.thiDua,
                        modifier = GlanceModifier.defaultWeight(),
                    )
                }

                Spacer(modifier = GlanceModifier.defaultWeight())

                // Footer row with last update time + open app link
                Row(
                    modifier = GlanceModifier
                        .fillMaxWidth()
                        .padding(top = 4.dp)
                        .clickable(actionStartActivity(openAppIntent)),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "Cập nhật: $timeStr (${if (summary.sourceStatus == "cached") "cache" else "trực tiếp"})",
                        style = TextStyle(color = WidgetColors.textSecondary, fontSize = 8.5.sp),
                        modifier = GlanceModifier.defaultWeight(),
                        maxLines = 1,
                    )
                    Text(
                        text = "Mở Sale Update ›",
                        style = TextStyle(
                            color = WidgetColors.brandGreen,
                            fontSize = 8.5.sp,
                            fontWeight = FontWeight.Bold,
                        ),
                    )
                }
            }
        }
    }
}

@Composable
private fun MetricPair(
    label: String,
    value: String,
    valueColor: GlanceColorProvider,
    modifier: GlanceModifier,
) {
    Column(modifier = modifier) {
        Text(
            text = label,
            style = TextStyle(color = WidgetColors.textSecondary, fontSize = 8.5.sp),
            maxLines = 1,
        )
        Text(
            text = value,
            style = TextStyle(color = valueColor, fontSize = 10.5.sp, fontWeight = FontWeight.Bold),
            maxLines = 1,
        )
    }
}

@Composable
private fun SmallStatTile(
    title: String,
    main: String,
    sub: String,
    deepLink: String,
    modifier: GlanceModifier,
) {
    Column(
        modifier = modifier
            .background(WidgetColors.card)
            .cornerRadius(9.dp)
            .padding(horizontal = 8.dp, vertical = 6.dp)
            .clickable(openPwaCallback(deepLink)),
    ) {
        Text(
            text = title,
            style = TextStyle(color = WidgetColors.textSecondary, fontSize = 8.5.sp),
            maxLines = 1,
        )
        Text(
            text = main,
            style = TextStyle(
                color = WidgetColors.textPrimary,
                fontSize = 10.5.sp,
                fontWeight = FontWeight.Bold,
            ),
            maxLines = 1,
        )
        Text(
            text = sub,
            style = TextStyle(color = WidgetColors.textSecondary, fontSize = 8.sp),
            maxLines = 1,
        )
    }
}

private fun formatPct(value: Double): String {
    return String.format(Locale.US, "%.1f", value)
}

private fun compactVnd(amount: Double): String {
    val abs = kotlin.math.abs(amount)
    return when {
        abs >= 1_000_000_000.0 -> String.format(Locale.US, "%.2f tỷ", abs / 1_000_000_000.0)
        abs >= 1_000_000.0 -> String.format(Locale.US, "%.1f tr", abs / 1_000_000.0)
        abs >= 1_000.0 -> String.format(Locale.US, "%.0fK", abs / 1_000.0)
        else -> NumberFormat.getIntegerInstance(Locale("vi", "VN")).format(abs) + "đ"
    }
}
