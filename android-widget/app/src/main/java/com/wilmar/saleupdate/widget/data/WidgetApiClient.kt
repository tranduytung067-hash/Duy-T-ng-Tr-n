package com.wilmar.saleupdate.widget.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

/**
 * HTTPS-only API client communicating with Sale Update's /api/widget/* endpoints.
 * Never logs credentials, tokens, or business payloads to Logcat.
 */
class WidgetApiClient {

    private val client = OkHttpClient.Builder()
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(12, TimeUnit.SECONDS)
        .followRedirects(false)
        .build()

    private val jsonMedia = "application/json; charset=utf-8".toMediaType()

    private fun validateHttpsBase(serverUrl: String): String? {
        val clean = serverUrl.trim().trimEnd('/')
        val parsed = clean.toHttpUrlOrNull() ?: return null
        if (!parsed.isHttps) return null
        return clean
    }

    suspend fun login(
        serverUrl: String,
        email: String,
        password: String,
    ): ApiResult<Pair<String, WidgetUser>> = withContext(Dispatchers.IO) {
        val base = validateHttpsBase(serverUrl)
            ?: return@withContext ApiResult.Error(400, "Địa chỉ máy chủ phải dùng HTTPS.")

        val bodyJson = JSONObject()
            .put("email", email.trim())
            .put("password", password)
            .toString()

        val request = Request.Builder()
            .url("$base/api/widget/login")
            .post(bodyJson.toRequestBody(jsonMedia))
            .build()

        executeSessionCall(request)
    }

    suspend fun exchangePairingCode(
        serverUrl: String,
        code: String,
    ): ApiResult<Pair<String, WidgetUser>> = withContext(Dispatchers.IO) {
        val base = validateHttpsBase(serverUrl)
            ?: return@withContext ApiResult.Error(400, "Địa chỉ máy chủ phải dùng HTTPS.")

        val bodyJson = JSONObject()
            .put("code", code.trim())
            .toString()

        val request = Request.Builder()
            .url("$base/api/widget/exchange")
            .post(bodyJson.toRequestBody(jsonMedia))
            .build()

        executeSessionCall(request)
    }

    private fun executeSessionCall(request: Request): ApiResult<Pair<String, WidgetUser>> {
        return try {
            client.newCall(request).execute().use { res ->
                val raw = res.body?.string().orEmpty()
                val obj = runCatching { JSONObject(raw) }.getOrNull()
                if (!res.isSuccessful || obj == null || !obj.optBoolean("ok", false)) {
                    val msg = obj?.optString("error").takeUnless { it.isNullOrBlank() }
                        ?: "Xác thực thất bại (mã ${res.code})."
                    return ApiResult.Error(res.code, msg, isUnauthorized = res.code == 401)
                }
                val token = obj.optString("token")
                val u = obj.optJSONObject("user") ?: return ApiResult.Error(500, "Phản hồi thiếu thông tin tài khoản.")
                if (token.isBlank()) return ApiResult.Error(500, "Phản hồi thiếu mã phiên.")
                val user = WidgetUser(
                    email = u.optString("email"),
                    role = u.optString("role"),
                    displayName = u.optString("displayName"),
                    mappedEmployee = u.optString("mappedEmployee"),
                    isSupervisor = u.optBoolean("isSupervisor", false),
                    isEmployeeView = u.optBoolean("isEmployeeView", true),
                )
                ApiResult.Success(token to user)
            }
        } catch (_: IOException) {
            ApiResult.Error(0, "Không có kết nối mạng hoặc máy chủ tạm thời không phản hồi.", isOffline = true)
        } catch (_: Exception) {
            ApiResult.Error(0, "Không thể kết nối tới máy chủ Sale Update.")
        }
    }

    suspend fun fetchSummary(
        serverUrl: String,
        token: String,
        selectedEmployee: String? = null,
        forceRefresh: Boolean = false,
    ): ApiResult<Pair<String, WidgetSummary>> = withContext(Dispatchers.IO) {
        val base = validateHttpsBase(serverUrl)
            ?: return@withContext ApiResult.Error(400, "Địa chỉ máy chủ phải dùng HTTPS.")

        val urlBuilder = "$base/api/widget/summary".toHttpUrlOrNull()?.newBuilder()
            ?: return@withContext ApiResult.Error(400, "URL API không hợp lệ.")

        if (!selectedEmployee.isNullOrBlank() && selectedEmployee != "Tất cả") {
            urlBuilder.addQueryParameter("employee", selectedEmployee)
        }
        if (forceRefresh) {
            urlBuilder.addQueryParameter("refresh", "1")
        }

        val request = Request.Builder()
            .url(urlBuilder.build())
            .header("Authorization", "Bearer $token")
            .get()
            .build()

        try {
            client.newCall(request).execute().use { res ->
                val raw = res.body?.string().orEmpty()
                if (res.code == 401) {
                    return@withContext ApiResult.Error(
                        401,
                        "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
                        isUnauthorized = true,
                    )
                }
                val obj = runCatching { JSONObject(raw) }.getOrNull()
                if (!res.isSuccessful || obj == null || !obj.optBoolean("ok", false)) {
                    val msg = obj?.optString("error").takeUnless { it.isNullOrBlank() }
                        ?: "Không thể tải dữ liệu (mã ${res.code})."
                    return@withContext ApiResult.Error(res.code, msg)
                }
                val parsed = WidgetSummary.fromJson(raw)
                    ?: return@withContext ApiResult.Error(500, "Dữ liệu trả về không đúng định dạng.")
                ApiResult.Success(raw to parsed)
            }
        } catch (_: IOException) {
            ApiResult.Error(0, "Đang ngoại tuyến — hiển thị dữ liệu lưu gần nhất.", isOffline = true)
        } catch (_: Exception) {
            ApiResult.Error(0, "Chưa thể đồng bộ dữ liệu lúc này.")
        }
    }

    suspend fun logout(serverUrl: String, token: String) = withContext(Dispatchers.IO) {
        val base = validateHttpsBase(serverUrl) ?: return@withContext
        val request = Request.Builder()
            .url("$base/api/widget/logout")
            .header("Authorization", "Bearer $token")
            .post("{}".toRequestBody(jsonMedia))
            .build()
        runCatching { client.newCall(request).execute().close() }
    }
}
