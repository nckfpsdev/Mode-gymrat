package com.hypertrophyos.app

import android.content.Intent
import android.os.Build
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateVariabilityRmssdRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.time.Duration
import java.time.Instant
import kotlin.reflect.KClass

/**
 * Read-only Android Health Connect bridge for Hypertrophy OS.
 *
 * JS API (see src/native/healthconnect.ts):
 *   availability() -> { status: available | not_installed | update_required | unsupported }
 *   requestHealthPermissions({ types }) -> { granted: [types] }
 *   getGrantedPermissions() -> { granted: [types] }
 *   read({ type, start, end }) -> { records: [{ uid, start, end, value?, unit?, origin, stages?, title? }] }
 *   openSettings()
 *
 * Only READ permissions are requested. Nothing is written to Health Connect.
 */
@CapacitorPlugin(name = "HealthConnect")
class HealthConnectPlugin : Plugin() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val contract = PermissionController.createRequestPermissionResultContract()

    private val recordTypes: Map<String, KClass<out Record>> = mapOf(
        "sleep" to SleepSessionRecord::class,
        "weight" to WeightRecord::class,
        "steps" to StepsRecord::class,
        "resting_hr" to RestingHeartRateRecord::class,
        "hrv" to HeartRateVariabilityRmssdRecord::class,
        "exercise" to ExerciseSessionRecord::class,
        "active_energy" to ActiveCaloriesBurnedRecord::class,
    )

    private fun permissionFor(type: String): String? = recordTypes[type]?.let { HealthPermission.getReadPermission(it) }

    private fun client(): HealthConnectClient? =
        if (HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE) HealthConnectClient.getOrCreate(context) else null

    override fun handleOnDestroy() {
        scope.cancel()
        super.handleOnDestroy()
    }

    @PluginMethod
    fun availability(call: PluginCall) {
        val status = when (HealthConnectClient.getSdkStatus(context)) {
            HealthConnectClient.SDK_AVAILABLE -> "available"
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "update_required"
            else -> if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) "unsupported" else "not_installed"
        }
        call.resolve(JSObject().put("status", status))
    }

    @PluginMethod
    fun requestHealthPermissions(call: PluginCall) {
        if (client() == null) return call.reject("Health Connect indisponível")
        val types = call.getArray("types")?.toList<String>() ?: recordTypes.keys.toList()
        val perms = types.mapNotNull { permissionFor(it) }.toSet()
        if (perms.isEmpty()) return call.reject("Nenhum tipo válido")
        startActivityForResult(call, contract.createIntent(context, perms), "onPermissionResult")
    }

    @ActivityCallback
    private fun onPermissionResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        // Re-query the controller: the result contract only reports newly granted permissions.
        resolveGranted(call)
    }

    @PluginMethod
    fun getGrantedPermissions(call: PluginCall) = resolveGranted(call)

    private fun resolveGranted(call: PluginCall) {
        val c = client() ?: return call.resolve(JSObject().put("granted", JSArray()))
        scope.launch {
            try {
                val granted = c.permissionController.getGrantedPermissions()
                val arr = JSArray()
                recordTypes.keys.filter { permissionFor(it) in granted }.forEach { arr.put(it) }
                call.resolve(JSObject().put("granted", arr))
            } catch (e: Exception) {
                call.reject(e.message ?: "Erro ao consultar permissões", e)
            }
        }
    }

    @PluginMethod
    fun read(call: PluginCall) {
        val c = client() ?: return call.reject("Health Connect indisponível")
        val type = call.getString("type") ?: return call.reject("type obrigatório")
        val kclass = recordTypes[type] ?: return call.reject("Tipo desconhecido: $type")
        val start = Instant.parse(call.getString("start"))
        val end = Instant.parse(call.getString("end"))
        scope.launch {
            try {
                val out = JSArray()
                var pageToken: String? = null
                do {
                    val response = c.readRecords(ReadRecordsRequest(kclass, TimeRangeFilter.between(start, end), pageSize = 500, pageToken = pageToken))
                    response.records.forEach { r -> toJs(r)?.let { out.put(it) } }
                    pageToken = response.pageToken
                } while (pageToken != null)
                call.resolve(JSObject().put("records", out))
            } catch (e: SecurityException) {
                call.reject("SecurityException: permissão ausente ou revogada para $type", e)
            } catch (e: Exception) {
                call.reject(e.message ?: "Erro de leitura", e)
            }
        }
    }

    @PluginMethod
    fun openSettings(call: PluginCall) {
        try {
            val intent = Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            call.resolve()
        } catch (e: Exception) {
            call.reject("Não foi possível abrir o Health Connect", e)
        }
    }

    private fun base(uid: String, start: Instant, end: Instant, origin: String) = JSObject().apply {
        put("uid", uid)
        put("start", start.toString())
        put("end", end.toString())
        put("origin", origin)
    }

    private fun stageName(stage: Int): String = when (stage) {
        SleepSessionRecord.STAGE_TYPE_AWAKE -> "awake"
        SleepSessionRecord.STAGE_TYPE_SLEEPING -> "sleeping"
        SleepSessionRecord.STAGE_TYPE_OUT_OF_BED -> "out_of_bed"
        SleepSessionRecord.STAGE_TYPE_LIGHT -> "light"
        SleepSessionRecord.STAGE_TYPE_DEEP -> "deep"
        SleepSessionRecord.STAGE_TYPE_REM -> "rem"
        SleepSessionRecord.STAGE_TYPE_AWAKE_IN_BED -> "awake_in_bed"
        else -> "unknown"
    }

    private fun toJs(r: Record): JSObject? {
        val origin = r.metadata.dataOrigin.packageName
        val uid = r.metadata.id
        return when (r) {
            is SleepSessionRecord -> base(uid, r.startTime, r.endTime, origin).apply {
                if (r.stages.isNotEmpty()) {
                    val stages = JSObject()
                    r.stages.groupBy { stageName(it.stage) }.forEach { (name, list) ->
                        stages.put(name, list.sumOf { Duration.between(it.startTime, it.endTime).toMinutes() })
                    }
                    put("stages", stages)
                }
                put("value", Duration.between(r.startTime, r.endTime).toMinutes())
                put("unit", "min")
                r.title?.let { put("title", it) }
            }
            is WeightRecord -> base(uid, r.time, r.time, origin).put("value", r.weight.inKilograms).put("unit", "kg")
            is StepsRecord -> base(uid, r.startTime, r.endTime, origin).put("value", r.count).put("unit", "steps")
            is RestingHeartRateRecord -> base(uid, r.time, r.time, origin).put("value", r.beatsPerMinute).put("unit", "bpm")
            is HeartRateVariabilityRmssdRecord -> base(uid, r.time, r.time, origin).put("value", r.heartRateVariabilityMillis).put("unit", "ms")
            is ExerciseSessionRecord -> base(uid, r.startTime, r.endTime, origin).apply {
                put("value", Duration.between(r.startTime, r.endTime).toMinutes())
                put("unit", "min")
                put("title", r.title ?: "exercise_type_${r.exerciseType}")
            }
            is ActiveCaloriesBurnedRecord -> base(uid, r.startTime, r.endTime, origin).put("value", r.energy.inKilocalories).put("unit", "kcal")
            else -> null
        }
    }
}
