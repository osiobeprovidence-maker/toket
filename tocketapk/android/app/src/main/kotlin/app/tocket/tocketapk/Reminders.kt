package app.tocket.tocketapk

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import org.json.JSONArray

object ReminderStore {
  private fun prefs(c: Context) = c.getSharedPreferences("event_reminders", Context.MODE_PRIVATE)
  private fun intent(c: Context, key: String, title: String, body: String, expires: Long = Long.MAX_VALUE): PendingIntent {
    val i = Intent(c, ReminderReceiver::class.java).apply {
      data = Uri.Builder().scheme("tocket-reminder").authority("event").appendPath(key).build()
      putExtra("key", key); putExtra("title", title); putExtra("body", body); putExtra("expires", expires)
    }
    return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }
  @Synchronized fun sync(c: Context, json: String) {
    val p = prefs(c)
    val alarms = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val previous = JSONArray(p.getString("rows", "[]"))
    for (i in 0 until previous.length()) {
      val row = previous.getJSONObject(i)
      alarms.cancel(intent(c, row.getString("key"), "", ""))
    }
    val rows = JSONArray(json)
    val delivered = p.getStringSet("delivered", emptySet()) ?: emptySet()
    val saved = JSONArray()
    val now = System.currentTimeMillis()
    for (i in 0 until rows.length()) {
      val row = rows.getJSONObject(i)
      val key = row.getString("key")
      val due = row.getLong("due"); val expires = row.getLong("expires")
      if (key in delivered || expires <= now) continue
      val pi = intent(c, key, row.getString("title"), row.getString("body"), expires)
      alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, maxOf(now + 1000, due), pi)
      saved.put(row)
    }
    p.edit().putString("rows", saved.toString()).apply()
  }
  @Synchronized fun syncActive(c: Context, json: String, uid: String? = null) {
    if (!enabled(c)) return
    if (uid != null && try { org.json.JSONObject(SessionVault.read(c) ?: "{}").optString("uid") != uid } catch (_: Exception) { true }) return
    sync(c, json)
  }
  @Synchronized fun restore(c: Context) { if (enabled(c)) sync(c, prefs(c).getString("rows", "[]") ?: "[]") }
  @Synchronized fun clear(c: Context) {
    sync(c, "[]"); prefs(c).edit().clear().commit(); ReminderSyncJob.cancel(c)
  }
  @Synchronized fun delivered(c: Context, key: String) {
    val p = prefs(c); val set = (p.getStringSet("delivered", emptySet()) ?: emptySet()).toMutableSet()
    set.add(key)
    p.edit().putStringSet("delivered", set).apply()
  }
  fun enabled(c: Context) = prefs(c).getBoolean("enabled", false)
  fun setEnabled(c: Context, value: Boolean) { prefs(c).edit().putBoolean("enabled", value).apply() }
}

class ReminderReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val key = intent.getStringExtra("key") ?: return
    if (!ReminderStore.enabled(context)) return
    if (System.currentTimeMillis() >= intent.getLongExtra("expires", Long.MAX_VALUE)) return
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
    if (!nm.areNotificationsEnabled()) return
    if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(NotificationChannel("events", "Event reminders", NotificationManager.IMPORTANCE_DEFAULT))
    val open = Intent(context, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
      putExtra("openInbox", true)
    }
    val tap = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(context, "events") else @Suppress("DEPRECATION") Notification.Builder(context)
    val notification = builder.setSmallIcon(R.drawable.notification_ticket)
      .setContentTitle(intent.getStringExtra("title") ?: "Your event is tomorrow")
      .setContentText(intent.getStringExtra("body") ?: "Open Tocket to view your ticket.")
      .setContentIntent(tap).setAutoCancel(true).build()
    nm.notify(key, 1, notification)
    ReminderStore.delivered(context, key)
  }
}

class ReminderBootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == Intent.ACTION_BOOT_COMPLETED && ReminderStore.enabled(context)) ReminderStore.restore(context)
  }
}
