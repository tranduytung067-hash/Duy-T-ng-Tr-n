package com.wilmar.saleupdate.widget.ui

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wilmar.saleupdate.widget.BuildConfig
import com.wilmar.saleupdate.widget.data.ApiResult
import com.wilmar.saleupdate.widget.data.WidgetRepository
import com.wilmar.saleupdate.widget.data.WidgetSummary
import com.wilmar.saleupdate.widget.widget.SaleUpdateWidgetReceiver
import com.wilmar.saleupdate.widget.worker.WidgetSyncScheduler
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val BrandScheme = lightColorScheme(
    primary = Color(0xFF078D68),
    onPrimary = Color.White,
    secondary = Color(0xFF064E48),
    background = Color(0xFFF8FAFC),
    surface = Color.White,
)

class MainActivity : ComponentActivity() {
    private var incomingPairCode by mutableStateOf<String?>(null)
    private var incomingServer by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        extractPairingDeepLink(intent)

        setContent {
            MaterialTheme(colorScheme = BrandScheme) {
                Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                    CompanionScreen(
                        incomingPairCode = incomingPairCode,
                        incomingServer = incomingServer,
                        onPairingConsumed = {
                            incomingPairCode = null
                            incomingServer = null
                        },
                    )
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        extractPairingDeepLink(intent)
    }

    private fun extractPairingDeepLink(intent: Intent?) {
        val data = intent?.data ?: return
        if (data.scheme == "saleupdate" && data.host == "pair") {
            val code = data.getQueryParameter("code")?.trim()
            val server = data.getQueryParameter("server")?.trim()?.takeIf { it.startsWith("https://") }
            if (!code.isNullOrBlank()) {
                incomingPairCode = code
                incomingServer = server
            }
        }
    }
}

@Composable
private fun CompanionScreen(
    incomingPairCode: String?,
    incomingServer: String?,
    onPairingConsumed: () -> Unit,
) {
    val context = LocalContext.current
    val repo = remember { WidgetRepository(context) }
    val scope = rememberCoroutineScope()

    var isLoggedIn by remember { mutableStateOf(repo.store.isLoggedIn()) }
    var summary by remember { mutableStateOf<WidgetSummary?>(repo.getCachedSummary()) }
    var statusMessage by remember { mutableStateOf<String?>(null) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(false) }

    var serverUrl by remember { mutableStateOf(repo.store.serverUrl) }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var pairCode by remember { mutableStateOf("") }
    var syncMinutes by remember { mutableLongStateOf(repo.store.syncIntervalMinutes) }
    var showEmpMenu by remember { mutableStateOf(false) }

    // Auto-handle one-tap deep-link pairing from Sale Update PWA
    LaunchedEffect(incomingPairCode) {
        val code = incomingPairCode ?: return@LaunchedEffect
        loading = true
        errorMessage = null
        statusMessage = "Đang ghép nối với Sale Update..."
        val targetServer = incomingServer ?: serverUrl
        when (val res = repo.pairWithCode(targetServer, code)) {
            is ApiResult.Success<WidgetSummary> -> {
                summary = res.data
                isLoggedIn = true
                serverUrl = repo.store.serverUrl
                statusMessage = "Ghép nối thành công! Hãy ghim Widget lên màn hình chính."
            }
            is ApiResult.Error -> {
                errorMessage = res.message
                statusMessage = null
            }
        }
        loading = false
        onPairingConsumed()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState()),
    ) {
        // Brand Header
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF064E48))
                .padding(horizontal = 20.dp, vertical = 22.dp),
        ) {
            Text(
                text = "SALE UPDATE WIDGET",
                color = Color.White,
                fontSize = 18.sp,
                fontWeight = FontWeight.Bold,
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "Ứng dụng bổ trợ hiển thị Tổng Quan trên màn hình chính Samsung Android",
                color = Color(0xFFA7F3D0),
                fontSize = 12.sp,
            )
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (!statusMessage.isNullOrBlank()) {
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color(0xFFECFDF5)),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    Text(
                        text = statusMessage!!,
                        color = Color(0xFF065F46),
                        fontSize = 13.sp,
                        modifier = Modifier.padding(12.dp),
                    )
                }
            }

            if (!errorMessage.isNullOrBlank()) {
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color(0xFFFEF2F2)),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    Text(
                        text = errorMessage!!,
                        color = Color(0xFF991B1B),
                        fontSize = 13.sp,
                        modifier = Modifier.padding(12.dp),
                    )
                }
            }

            if (!isLoggedIn) {
                // Login Form (never saves password!)
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    shape = RoundedCornerShape(16.dp),
                    elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Text(
                            text = "Đăng nhập tài khoản Sale Update",
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp,
                        )
                        Text(
                            text = "Mật khẩu chỉ gửi qua HTTPS để xác thực và KHÔNG lưu trên điện thoại.",
                            fontSize = 11.sp,
                            color = Color(0xFF64748B),
                        )

                        OutlinedTextField(
                            value = email,
                            onValueChange = { email = it },
                            label = { Text("Email đăng nhập") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                        )
                        OutlinedTextField(
                            value = password,
                            onValueChange = { password = it },
                            label = { Text("Mật khẩu") },
                            singleLine = true,
                            visualTransformation = PasswordVisualTransformation(),
                            modifier = Modifier.fillMaxWidth(),
                        )
                        OutlinedTextField(
                            value = serverUrl,
                            onValueChange = { serverUrl = it },
                            label = { Text("Địa chỉ máy chủ (HTTPS)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                        )

                        Button(
                            onClick = {
                                scope.launch {
                                    loading = true
                                    errorMessage = null
                                    statusMessage = null
                                    when (val res = repo.login(serverUrl, email, password)) {
                                        is ApiResult.Success<WidgetSummary> -> {
                                            password = ""
                                            summary = res.data
                                            isLoggedIn = true
                                            statusMessage = "Đăng nhập thành công!"
                                        }
                                        is ApiResult.Error -> errorMessage = res.message
                                    }
                                    loading = false
                                }
                            },
                            enabled = !loading && email.isNotBlank() && password.isNotBlank(),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            if (loading) {
                                CircularProgressIndicator(
                                    color = Color.White,
                                    strokeWidth = 2.dp,
                                    modifier = Modifier.height(18.dp),
                                )
                            } else {
                                Text("Đăng nhập & Đồng bộ")
                            }
                        }
                    }
                }

                // Or paste pairing code from PWA
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    shape = RoundedCornerShape(16.dp),
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(
                            text = "Hoặc nhập mã ghép nối từ PWA",
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp,
                        )
                        OutlinedTextField(
                            value = pairCode,
                            onValueChange = { pairCode = it },
                            label = { Text("Mã ghép nối (dùng 1 lần, hiệu lực 5 phút)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                        )
                        OutlinedButton(
                            onClick = {
                                scope.launch {
                                    loading = true
                                    errorMessage = null
                                    when (val res = repo.pairWithCode(serverUrl, pairCode)) {
                                        is ApiResult.Success<WidgetSummary> -> {
                                            pairCode = ""
                                            summary = res.data
                                            isLoggedIn = true
                                            statusMessage = "Ghép nối thành công!"
                                        }
                                        is ApiResult.Error -> errorMessage = res.message
                                    }
                                    loading = false
                                }
                            },
                            enabled = !loading && pairCode.isNotBlank(),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text("Xác nhận mã ghép nối")
                        }
                    }
                }
            } else {
                // Connected Account & Widget Controls
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    shape = RoundedCornerShape(16.dp),
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Text(
                            text = repo.store.userDisplayName ?: "Tài khoản đã kết nối",
                            fontWeight = FontWeight.Bold,
                            fontSize = 16.sp,
                        )
                        Text(
                            text = "${repo.store.userEmail.orEmpty()} • ${repo.store.userRole.orEmpty()}",
                            fontSize = 12.sp,
                            color = Color(0xFF64748B),
                        )
                        val syncText = if (repo.store.lastSyncEpochMs > 0L) {
                            SimpleDateFormat("HH:mm dd/MM/yyyy", Locale.getDefault())
                                .format(Date(repo.store.lastSyncEpochMs))
                        } else {
                            "Chưa đồng bộ"
                        }
                        Text(
                            text = "Cập nhật gần nhất: $syncText",
                            fontSize = 12.sp,
                            color = Color(0xFF078D68),
                            fontWeight = FontWeight.Medium,
                        )

                        summary?.let { s ->
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = "Doanh số: ${s.sales.formattedActual} / ${s.sales.formattedTarget} (${s.sales.completionRate}%)",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                            Text(
                                text = "Ngành đạt tiến độ: ${s.sectors.onPaceCount}/${s.sectors.totalCount} • ${s.cycle.name} (${s.cycle.percentage}%)",
                                fontSize = 12.sp,
                                color = Color(0xFF475569),
                            )

                            // Supervisor employee filter selector
                            if (s.user.isSupervisor && s.availableEmployees.size > 1) {
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = "Phạm vi hiển thị trên Widget:",
                                    fontSize = 12.sp,
                                    color = Color(0xFF64748B),
                                )
                                OutlinedButton(onClick = { showEmpMenu = true }) {
                                    Text(repo.store.selectedEmployee)
                                }
                                DropdownMenu(
                                    expanded = showEmpMenu,
                                    onDismissRequest = { showEmpMenu = false },
                                ) {
                                    s.availableEmployees.forEach { emp ->
                                        DropdownMenuItem(
                                            text = { Text(emp) },
                                            onClick = {
                                                showEmpMenu = false
                                                scope.launch {
                                                    loading = true
                                                    when (val r = repo.switchEmployee(emp)) {
                                                        is ApiResult.Success<WidgetSummary> -> summary = r.data
                                                        is ApiResult.Error -> errorMessage = r.message
                                                    }
                                                    loading = false
                                                }
                                            },
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // Sync Interval Picker
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    shape = RoundedCornerShape(16.dp),
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text("Tần suất tự động cập nhật", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf(15L, 30L).forEach { mins ->
                                FilterChip(
                                    selected = syncMinutes == mins,
                                    onClick = {
                                        syncMinutes = mins
                                        repo.store.syncIntervalMinutes = mins
                                        WidgetSyncScheduler.schedulePeriodic(context, mins)
                                        statusMessage = "Đã đặt lịch cập nhật mỗi $mins phút."
                                    },
                                    label = { Text("$mins phút") },
                                )
                            }
                        }
                    }
                }

                // Action Buttons
                Button(
                    onClick = {
                        scope.launch {
                            loading = true
                            errorMessage = null
                            when (val res = repo.refreshSummary(forceRefresh = true)) {
                                is ApiResult.Success<WidgetSummary> -> {
                                    summary = res.data
                                    statusMessage = "Đã làm mới dữ liệu Widget!"
                                }
                                is ApiResult.Error -> {
                                    errorMessage = res.message
                                    if (res.isUnauthorized) {
                                        isLoggedIn = false
                                        summary = null
                                    }
                                }
                            }
                            loading = false
                        }
                    },
                    enabled = !loading,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(if (loading) "Đang đồng bộ..." else "Cập nhật dữ liệu ngay")
                }

                OutlinedButton(
                    onClick = {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                            val awm = context.getSystemService(AppWidgetManager::class.java)
                            val provider = ComponentName(context, SaleUpdateWidgetReceiver::class.java)
                            if (awm != null && awm.isRequestPinAppWidgetSupported) {
                                awm.requestPinAppWidget(provider, null, null)
                            } else {
                                statusMessage = "Nhấn giữ màn hình chính Samsung → Widget → Sale Update (4×3)."
                            }
                        } else {
                            statusMessage = "Nhấn giữ màn hình chính Samsung → Widget → Sale Update (4×3)."
                        }
                    },
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text("Ghim Widget 4×3 lên màn hình chính")
                }

                OutlinedButton(
                    onClick = {
                        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(BuildConfig.DEFAULT_SERVER_URL))
                        runCatching { context.startActivity(intent) }
                    },
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text("Mở ứng dụng Sale Update (PWA)")
                }

                TextButton(
                    onClick = {
                        scope.launch {
                            loading = true
                            repo.logout()
                            summary = null
                            isLoggedIn = false
                            errorMessage = null
                            statusMessage = "Đã đăng xuất và xóa toàn bộ dữ liệu đệm trên Widget."
                            loading = false
                        }
                    },
                    colors = ButtonDefaults.textButtonColors(contentColor = Color(0xFFDC2626)),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text("Đăng xuất & Xóa dữ liệu Widget")
                }
            }
        }
    }
}
