package app.tocket.tocketapk

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

class ReminderSyncJob : JobService() {
  companion object {
    private const val JOB_ID = 72631
    fun schedule(c: Context) {
      val scheduler = c.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler
      if (scheduler.getPendingJob(JOB_ID) != null) return
      val job = JobInfo.Builder(JOB_ID, ComponentName(c, ReminderSyncJob::class.java))
        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
        .setPeriodic(30 * 60 * 1000L).setPersisted(true).build()
      scheduler.schedule(job)
    }
    fun cancel(c: Context) {
      (c.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler).cancel(JOB_ID)
    }
  }
  @Volatile private var stopped = false
  private fun post(url: String, body: String, type: String, token: String? = null): JSONObject {
    val conn = URL(url).openConnection() as HttpURLConnection
    try {
      conn.requestMethod = "POST"; conn.connectTimeout = 20000; conn.readTimeout = 20000
      conn.doOutput = true; conn.setRequestProperty("Content-Type", type)
      if (token != null) conn.setRequestProperty("Authorization", "Bearer " + token)
      conn.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
      if (conn.responseCode !in 200..299) throw IllegalStateException("Request failed")
      return JSONObject(conn.inputStream.bufferedReader().use { it.readText() })
    } finally { conn.disconnect() }
  }
  private fun update() {
    if (!ReminderStore.enabled(this)) return
    val session = JSONObject(SessionVault.read(this) ?: return)
    val refresh = session.optString("refreshToken")
    if (refresh.isEmpty()) return
    val form = "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(refresh, "UTF-8")
    val auth = post("https://securetoken.googleapis.com/v1/token?key=AIzaSyAvGQA7ASX2Mss60EFN40f33yQ0pvt_yOY", form, "application/x-www-form-urlencoded")
    val token = auth.getString("id_token")
    val next = auth.optString("refresh_token", refresh)
    if (next != refresh) SessionVault.rotate(this, refresh, next)
    val query = JSONObject().put("path", "wallet:list").put("args", JSONObject()).put("format", "json")
    val result = post("https://fantastic-labrador-205.eu-west-1.convex.cloud/api/query", query.toString(), "application/json", token)
    if (result.optString("status") != "success") return
    val tickets = result.getJSONObject("value").getJSONArray("tickets")
    val rows = JSONArray()
    val parser = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { isLenient = false }
    val now = System.currentTimeMillis()
    for (i in 0 until tickets.length()) {
      val t = tickets.getJSONObject(i)
      if (t.optBoolean("attended") || t.optBoolean("isSample")) continue
      val date = try { parser.parse(t.getString("eventDate")) } catch (_: Exception) { null } ?: continue
      val match = Regex("""^(\d{1,2}):(\d{2})\s*(AM|PM)?$""", RegexOption.IGNORE_CASE)
        .matchEntire(t.optString("eventTime").trim()) ?: continue
      var hour = match.groupValues[1].toInt()
      val minute = match.groupValues[2].toInt()
      val period = match.groupValues[3].uppercase(Locale.US)
      if (period.isNotEmpty()) hour = hour % 12 + if (period == "PM") 12 else 0
      if (hour > 23 || minute > 59) continue
      val start = Calendar.getInstance().apply {
        time = date; set(Calendar.HOUR_OF_DAY, hour); set(Calendar.MINUTE, minute)
        set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
      }.timeInMillis
      val midnight = date.time
      val nine = Calendar.getInstance().apply {
        time = date; set(Calendar.HOUR_OF_DAY, 9); set(Calendar.MINUTE, 0)
        set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
      }.timeInMillis
      val morning = maxOf(midnight, minOf(nine, start - 3600000L))
      val id = t.optString("id")
      if (id.isEmpty()) continue
      val venue = t.optString("venue")
      val slots = listOf(
        Triple("threeDays", start - 72 * 3600000L, "Your event is in 3 days"),
        Triple("dayBefore", start - 24 * 3600000L, "Your event is in 1 day"),
        Triple("eventDayMorning", morning, "Your event is today"),
        Triple("eventDay", start, "Your event is starting")
      )
      for ((kind, due, title) in slots) {
        val expires = when (kind) {
          "eventDay" -> start + 15 * 60000L
          "eventDayMorning" -> start
          else -> due + 3600000L
        }
        if (expires <= now) continue
        rows.put(JSONObject().put("key", id + "|" + t.getString("eventDate") + "|" + kind)
          .put("due", due).put("expires", expires).put("title", title)
          .put("body", t.optString("eventName", "Your event") + if (venue.isEmpty()) "" else " · " + venue))
      }
    }
    if (!stopped) ReminderStore.syncActive(this, rows.toString(), session.optString("uid"))
  }
  override fun onStartJob(params: JobParameters): Boolean {
    stopped = false
    Thread {
      try { update() } catch (_: Exception) { /* Retry on the next scheduled sync. */ }
      finally { Handler(Looper.getMainLooper()).post { if (!stopped) jobFinished(params, false) } }
    }.start()
    return true
  }
  override fun onStopJob(params: JobParameters): Boolean { stopped = true; return true }
}
