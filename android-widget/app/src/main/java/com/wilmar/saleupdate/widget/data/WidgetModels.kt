package com.wilmar.saleupdate.widget.data

import org.json.JSONArray
import org.json.JSONObject

data class WidgetUser(
    val email: String,
    val role: String,
    val displayName: String,
    val mappedEmployee: String,
    val isSupervisor: Boolean,
    val isEmployeeView: Boolean,
)

data class WidgetCycle(
    val name: String,
    val startDateVN: String,
    val endDateVN: String,
    val currentDayNum: Int,
    val totalDays: Int,
    val remainingWorkDays: Int,
    val percentage: Int,
)

data class WidgetSales(
    val totalTarget: Double,
    val totalActual: Double,
    val difference: Double,
    val deficit: Double,
    val isOverachieved: Boolean,
    val completionRate: Double,
    val formattedTarget: String,
    val formattedActual: String,
    val formattedDelta: String,
)

data class WidgetSectorItem(
    val category: String,
    val completionRate: Double,
    val onPace: Boolean,
)

data class WidgetSectors(
    val onPaceCount: Int,
    val totalCount: Int,
    val slowTop3: List<WidgetSectorItem>,
)

data class WidgetActivationMetric(
    val target: Double,
    val actual: Double,
    val percentage: Double,
    val visible: Boolean = true,
)

data class WidgetActivation(
    val k3: WidgetActivationMetric,
    val k4: WidgetActivationMetric,
    val khChuan: WidgetActivationMetric,
    val hrc: WidgetActivationMetric,
)

data class WidgetDisplayStats(
    val totalParticipants: Double,
    val totalAchieved: Double,
    val totalNoPhotos: Double,
    val rate: Double,
)

data class WidgetCompetition(
    val activeCount: Int,
    val rewardedEmpCount: Int,
    val totalEmployees: Int,
    val grandTotalBonus: Long,
    val employeeCompletedCount: Int,
    val employeeTotalBonus: Long,
)

data class WidgetDeepLinks(
    val baseUrl: String,
    val trangChu: String,
    val doanhSo: String,
    val kichHoat: String,
    val trungBay: String,
    val thiDua: String,
    val chamCong: String,
)

data class WidgetSummary(
    val user: WidgetUser,
    val selectedEmployee: String,
    val availableEmployees: List<String>,
    val dataDate: String,
    val updatedAt: String,
    val sourceStatus: String,
    val cycle: WidgetCycle,
    val sales: WidgetSales,
    val sectors: WidgetSectors,
    val activation: WidgetActivation,
    val display: WidgetDisplayStats,
    val naturalDisplay: WidgetDisplayStats,
    val competition: WidgetCompetition,
    val deepLinks: WidgetDeepLinks,
) {
    companion object {
        fun fromJson(raw: String): WidgetSummary? = runCatching {
            val obj = JSONObject(raw)
            val userObj = obj.getJSONObject("user")
            val scopeObj = obj.getJSONObject("scope")
            val metaObj = obj.getJSONObject("meta")
            val cycleObj = obj.getJSONObject("cycle")
            val salesObj = obj.getJSONObject("sales")
            val sectorsObj = obj.getJSONObject("sectors")
            val actObj = obj.getJSONObject("activation")
            val dispObj = obj.getJSONObject("display")
            val natObj = obj.getJSONObject("naturalDisplay")
            val compObj = obj.getJSONObject("competition")
            val linkObj = obj.getJSONObject("deepLinks")

            val emps = mutableListOf<String>()
            val empArr: JSONArray = scopeObj.optJSONArray("availableEmployees") ?: JSONArray()
            for (i in 0 until empArr.length()) {
                emps.add(empArr.optString(i))
            }

            val slowList = mutableListOf<WidgetSectorItem>()
            val slowArr: JSONArray = sectorsObj.optJSONArray("slowTop3") ?: JSONArray()
            for (i in 0 until slowArr.length()) {
                val s = slowArr.getJSONObject(i)
                slowList.add(
                    WidgetSectorItem(
                        category = s.optString("category"),
                        completionRate = s.optDouble("completionRate", 0.0),
                        onPace = s.optBoolean("onPace", false),
                    )
                )
            }

            fun parseAct(key: String, defaultVisible: Boolean = true): WidgetActivationMetric {
                val m = actObj.optJSONObject(key) ?: JSONObject()
                return WidgetActivationMetric(
                    target = m.optDouble("target", 0.0),
                    actual = m.optDouble("actual", 0.0),
                    percentage = m.optDouble("percentage", 0.0),
                    visible = m.optBoolean("visible", defaultVisible),
                )
            }

            WidgetSummary(
                user = WidgetUser(
                    email = userObj.optString("email"),
                    role = userObj.optString("role"),
                    displayName = userObj.optString("displayName"),
                    mappedEmployee = userObj.optString("mappedEmployee"),
                    isSupervisor = userObj.optBoolean("isSupervisor", false),
                    isEmployeeView = userObj.optBoolean("isEmployeeView", true),
                ),
                selectedEmployee = scopeObj.optString("selectedEmployee", "Tất cả"),
                availableEmployees = emps,
                dataDate = metaObj.optString("dataDate"),
                updatedAt = metaObj.optString("updatedAt"),
                sourceStatus = metaObj.optString("sourceStatus", "live"),
                cycle = WidgetCycle(
                    name = cycleObj.optString("name"),
                    startDateVN = cycleObj.optString("startDateVN"),
                    endDateVN = cycleObj.optString("endDateVN"),
                    currentDayNum = cycleObj.optInt("currentDayNum", 0),
                    totalDays = cycleObj.optInt("totalDays", 30),
                    remainingWorkDays = cycleObj.optInt("remainingWorkDays", 0),
                    percentage = cycleObj.optInt("percentage", 0),
                ),
                sales = WidgetSales(
                    totalTarget = salesObj.optDouble("totalTarget", 0.0),
                    totalActual = salesObj.optDouble("totalActual", 0.0),
                    difference = salesObj.optDouble("difference", 0.0),
                    deficit = salesObj.optDouble("deficit", 0.0),
                    isOverachieved = salesObj.optBoolean("isOverachieved", false),
                    completionRate = salesObj.optDouble("completionRate", 0.0),
                    formattedTarget = salesObj.optString("formattedTarget", "0 ₫"),
                    formattedActual = salesObj.optString("formattedActual", "0 ₫"),
                    formattedDelta = salesObj.optString("formattedDelta", "0 ₫"),
                ),
                sectors = WidgetSectors(
                    onPaceCount = sectorsObj.optInt("onPaceCount", 0),
                    totalCount = sectorsObj.optInt("totalCount", 9),
                    slowTop3 = slowList,
                ),
                activation = WidgetActivation(
                    k3 = parseAct("k3", true),
                    k4 = parseAct("k4", true),
                    khChuan = parseAct("khChuan", false),
                    hrc = parseAct("hrc", false),
                ),
                display = WidgetDisplayStats(
                    totalParticipants = dispObj.optDouble("totalParticipants", 0.0),
                    totalAchieved = dispObj.optDouble("totalAchieved", 0.0),
                    totalNoPhotos = dispObj.optDouble("totalNoPhotos", 0.0),
                    rate = dispObj.optDouble("rate", 0.0),
                ),
                naturalDisplay = WidgetDisplayStats(
                    totalParticipants = natObj.optDouble("khThamGia", 0.0),
                    totalAchieved = natObj.optDouble("khDat", 0.0),
                    totalNoPhotos = natObj.optDouble("khKhongBoAnh", 0.0),
                    rate = natObj.optDouble("rate", 0.0),
                ),
                competition = WidgetCompetition(
                    activeCount = compObj.optInt("activeCount", 0),
                    rewardedEmpCount = compObj.optInt("rewardedEmpCount", 0),
                    totalEmployees = compObj.optInt("totalEmployees", 0),
                    grandTotalBonus = compObj.optLong("grandTotalBonus", 0L),
                    employeeCompletedCount = compObj.optInt("employeeCompletedCount", 0),
                    employeeTotalBonus = compObj.optLong("employeeTotalBonus", 0L),
                ),
                deepLinks = WidgetDeepLinks(
                    baseUrl = linkObj.optString("baseUrl"),
                    trangChu = linkObj.optString("trangChu"),
                    doanhSo = linkObj.optString("doanhSo"),
                    kichHoat = linkObj.optString("kichHoat"),
                    trungBay = linkObj.optString("trungBay"),
                    thiDua = linkObj.optString("thiDua"),
                    chamCong = linkObj.optString("chamCong"),
                ),
            )
        }.getOrNull()
    }
}

sealed class ApiResult<out T> {
    data class Success<out T>(val data: T) : ApiResult<T>()
    data class Error(
        val code: Int,
        val message: String,
        val isUnauthorized: Boolean = false,
        val isOffline: Boolean = false,
    ) : ApiResult<Nothing>()
}
