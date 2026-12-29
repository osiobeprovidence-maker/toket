package app.tocket.tocketapk

import android.app.Activity
import android.content.Intent
import android.provider.OpenableColumns
import android.util.Base64
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
  private var wrappedSave: MethodChannel.Result? = null
  private var wrappedBytes: ByteArray? = null
  private var deviceChannel: MethodChannel? = null
  private var permissionPending: MethodChannel.Result? = null
  private var pending: MethodChannel.Result? = null
  private var pickingMedia = false
  private var googlePending: MethodChannel.Result? = null
  private var googleVerifier: String? = null
  private var locationPending: MethodChannel.Result? = null
  private var contactPending: MethodChannel.Result? = null
  private fun getGroupLocation() {
    val result = locationPending ?: return
    val manager = getSystemService(LOCATION_SERVICE) as android.location.LocationManager
    val provider = listOf(android.location.LocationManager.GPS_PROVIDER, android.location.LocationManager.NETWORK_PROVIDER)
      .firstOrNull { runCatching { manager.isProviderEnabled(it) }.getOrDefault(false) }
    if (provider == null) { locationPending = null; result.error("location", "Turn on device location first.", null); return }
    val handler = android.os.Handler(android.os.Looper.getMainLooper())
    val listener = object : android.location.LocationListener {
      override fun onLocationChanged(location: android.location.Location) {
        if (locationPending !== result) return
        locationPending = null
        manager.removeUpdates(this)
        result.success(mapOf("lat" to location.latitude, "lon" to location.longitude, "accuracy" to location.accuracy.toDouble()))
      }
      override fun onProviderEnabled(provider: String) {}
      override fun onProviderDisabled(provider: String) {}
      @Deprecated("Deprecated in Java")
      override fun onStatusChanged(provider: String?, status: Int, extras: android.os.Bundle?) {}
    }
    try {
      manager.requestSingleUpdate(provider, listener, android.os.Looper.getMainLooper())
      handler.postDelayed({
        if (locationPending === result) {
          locationPending = null; manager.removeUpdates(listener)
          result.error("location", "Could not get your location. Try again outdoors.", null)
        }
      }, 20000)
    } catch (e: Exception) { locationPending = null; result.error("location", e.message, null) }
  }
  override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
    super.configureFlutterEngine(flutterEngine)
    deviceChannel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "app.tocket/device")
    deviceChannel!!.setMethodCallHandler { call, result ->
      try {
        when (call.method) {
          "groupLocation" -> {
            if (locationPending != null) result.error("busy", "Location request already open.", null)
            else {
              locationPending = result
              if (checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) != android.content.pm.PackageManager.PERMISSION_GRANTED)
                requestPermissions(arrayOf(android.Manifest.permission.ACCESS_FINE_LOCATION, android.Manifest.permission.ACCESS_COARSE_LOCATION), 703)
              else getGroupLocation()
            }
          }
          "groupDirections" -> {
            val coords = call.arguments as String
            startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse("https://www.google.com/maps/dir/?api=1&destination=" + android.net.Uri.encode(coords))))
            result.success(true)
          }
          "pickGroupContact" -> {
            if (contactPending != null) result.error("busy", "Contact picker is open.", null)
            else {
              contactPending = result
              startActivityForResult(Intent(Intent.ACTION_PICK, android.provider.ContactsContract.CommonDataKinds.Phone.CONTENT_URI), 704)
            }
          }
          "notificationStatus" -> {
            val nm = getSystemService(NOTIFICATION_SERVICE) as android.app.NotificationManager
            result.success(ReminderStore.enabled(this) && nm.areNotificationsEnabled())
          }
          "requestNotifications" -> {
            if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
              if (permissionPending != null) result.error("busy", "Permission request is already open", null)
              else { permissionPending = result; requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 702) }
            } else {
              val nm = getSystemService(NOTIFICATION_SERVICE) as android.app.NotificationManager
              ReminderStore.setEnabled(this, nm.areNotificationsEnabled()); result.success(nm.areNotificationsEnabled())
            }
          }
          "disableNotifications" -> { ReminderStore.clear(this); result.success(true) }
          "syncReminders" -> {
            if (ReminderStore.enabled(this)) {
              ReminderStore.syncActive(this, call.arguments as String)
              ReminderSyncJob.schedule(this)
            }
            result.success(true)
          }
          "clearReminders" -> { ReminderStore.clear(this); result.success(true) }
          "testNotification" -> {
            if (ReminderStore.enabled(this)) {
              sendBroadcast(Intent(this, ReminderReceiver::class.java).apply {
                putExtra("key", "test-" + System.currentTimeMillis())
                putExtra("title", "Tocket notifications are on")
                putExtra("body", "Your event reminders will appear here.")
              })
            }
            result.success(true)
          }
          "notificationSettings" -> {
            val i = if (android.os.Build.VERSION.SDK_INT >= 26) Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, packageName)
              else Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + packageName))
            startActivity(i); result.success(true)
          }
          "timeZone" -> result.success(java.util.TimeZone.getDefault().id)
          "loadPreferences" -> result.success(getSharedPreferences("display_preferences", MODE_PRIVATE).getString("value", null))
          "savePreferences" -> { getSharedPreferences("display_preferences", MODE_PRIVATE).edit().putString("value", call.arguments as String).apply(); result.success(true) }
          "takeOpenInbox" -> { val open = intent.getBooleanExtra("openInbox", false); intent.removeExtra("openInbox"); result.success(open) }
          "openProfileWeb" -> { startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse("https://tocket.vercel.app/profile"))); result.success(true) }
          "openWebRoute" -> {
            val route = (call.arguments as? String ?: "/profile").trim()
            val safeRoute = if (route.startsWith("/") && !route.startsWith("//")) route else "/profile"
            startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse("https://tocket.vercel.app" + safeRoute)))
            result.success(true)
          }
          "openTicketFile" -> {
            val args = call.arguments as Map<*, *>
            val bytes = args["bytes"] as ByteArray
            val name = (args["name"] as? String ?: "tocket-ticket.pdf").replace(Regex("[^A-Za-z0-9._-]"), "_")
            val mime = args["mimeType"] as? String ?: "application/pdf"
            val dir = java.io.File(cacheDir, "ticket").apply { mkdirs() }
            val file = java.io.File(dir, name).apply { writeBytes(bytes) }
            val uri = androidx.core.content.FileProvider.getUriForFile(this, packageName + ".wrappedfiles", file)
            val view = Intent(Intent.ACTION_VIEW).apply { setDataAndType(uri, mime); addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION) }
            startActivity(Intent.createChooser(view, "Open original ticket"))
            result.success(true)
          }
          "saveSession" -> { SessionVault.write(this, call.arguments as String); result.success(true) }
          "loadSession" -> result.success(SessionVault.read(this))
          "clearSession" -> { SessionVault.clear(this); result.success(true) }
          "googleSignIn" -> {
            if (googlePending != null) { result.error("busy", "Sign-in is already open", null) } else {
              val random = ByteArray(32); java.security.SecureRandom().nextBytes(random)
              val verifier = Base64.encodeToString(random, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
              val hash = java.security.MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray(Charsets.US_ASCII))
              val challenge = Base64.encodeToString(hash, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
              googlePending = result; googleVerifier = verifier
              startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse("https://tocket.vercel.app/mobile-auth?challenge=" + challenge)))
            }
          }
          "shareText" -> {
            val send = Intent(Intent.ACTION_SEND).apply {
              type = "text/plain"; putExtra(Intent.EXTRA_TEXT, call.arguments as String)
            }
            startActivity(Intent.createChooser(send, "Share Tocket recap")); result.success(true)
          }
          "shareWrappedImage" -> {
            val bytes = call.arguments as ByteArray
            val dir = java.io.File(cacheDir, "wrapped").apply { mkdirs() }
            val file = java.io.File(dir, "tocket-wrapped.png").apply { writeBytes(bytes) }
            val uri = androidx.core.content.FileProvider.getUriForFile(this, packageName + ".wrappedfiles", file)
            val send = Intent(Intent.ACTION_SEND).apply {
              type = "image/png"; putExtra(Intent.EXTRA_STREAM, uri)
              addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            startActivity(Intent.createChooser(send, "Share Tocket Wrapped")); result.success(true)
          }
          "saveWrappedImage" -> {
            if (wrappedSave != null) result.error("busy", "Save already open.", null)
            else {
              wrappedSave = result; wrappedBytes = call.arguments as ByteArray
              startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE); type = "image/png"
                putExtra(Intent.EXTRA_TITLE, "tocket-wrapped.png")
              }, 705)
            }
          }
          "playVideo" -> {
            val file = java.io.File.createTempFile("tocket-video-", ".media", cacheDir)
            file.writeBytes(call.arguments as ByteArray)
            val video = android.widget.VideoView(this)
            video.setVideoPath(file.absolutePath)
            val dialog = android.app.AlertDialog.Builder(this).setView(video).setPositiveButton("Close", null).create()
            dialog.setOnDismissListener { video.stopPlayback(); file.delete() }
            dialog.show()
            video.setOnPreparedListener { video.start() }
            result.success(true)
          }
          "pickFile", "pickMedia" -> {
            if (pending != null) { result.error("busy", "File picker is open", null) } else {
              pickingMedia = call.method == "pickMedia"
              pending = result
              val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE); type = "*/*"
                putExtra(Intent.EXTRA_MIME_TYPES, if (pickingMedia) arrayOf("image/jpeg","image/png","image/webp","video/mp4","video/webm") else arrayOf("image/jpeg","image/png","image/webp","application/pdf"))
              }
              startActivityForResult(intent, 701)
            }
          }
          else -> result.notImplemented()
        }
      } catch (e: Exception) { pending = null; googlePending = null; googleVerifier = null; result.error("device", e.message, null) }
    }
  }
  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    if (intent.getBooleanExtra("openInbox", false)) {
      deviceChannel?.invokeMethod("openInbox", null)
      intent.removeExtra("openInbox")
    }
    val uri = intent.data ?: return
    if (uri.scheme != "tocket" || uri.host != "auth") return
    val code = uri.getQueryParameter("code")
    val callback = googlePending; val verifier = googleVerifier
    googlePending = null; googleVerifier = null
    if (code != null && code.matches(Regex("[a-f0-9]{64}")) && verifier != null) callback?.success(mapOf("code" to code, "verifier" to verifier))
    else callback?.error("cancelled", "Sign-in cancelled. Please try again.", null)
  }
  override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults)
    if (requestCode == 703) {
      if (checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED) getGroupLocation()
      else { locationPending?.error("location", "Location permission was denied.", null); locationPending = null }
    }
    if (requestCode == 702) {
      val allowed = grantResults.isNotEmpty() && grantResults[0] == android.content.pm.PackageManager.PERMISSION_GRANTED
      ReminderStore.setEnabled(this, allowed)
      permissionPending?.success(allowed); permissionPending = null
    }
  }
  override fun onResume() {
    super.onResume()
    if (googlePending != null) {
      googlePending?.error("cancelled", "Sign-in cancelled. Please try again.", null)
      googlePending = null; googleVerifier = null
    }
  }
  @Deprecated("Deprecated in Java")
  override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
    super.onActivityResult(requestCode, resultCode, data)
    if (requestCode == 705) {
      val result = wrappedSave
      val bytes = wrappedBytes
      wrappedSave = null; wrappedBytes = null
      if (resultCode != Activity.RESULT_OK || data?.data == null || bytes == null) {
        result?.success(false)
      } else {
        try {
          contentResolver.openOutputStream(data.data!!)?.use { it.write(bytes) }
            ?: throw java.io.IOException("Could not open destination.")
          result?.success(true)
        } catch (e: Exception) { result?.error("save", e.message, null) }
      }
      return
    }
    if (requestCode == 704) {
      val callback = contactPending; contactPending = null
      val uri = data?.data
      if (resultCode != Activity.RESULT_OK || uri == null) { callback?.success(null); return }
      try {
        val phone = contentResolver.query(uri, arrayOf(android.provider.ContactsContract.CommonDataKinds.Phone.NUMBER), null, null, null)?.use { c ->
          if (c.moveToFirst()) c.getString(0) else null
        }
        callback?.success(phone)
      } catch (e: Exception) { callback?.error("contact", e.message, null) }
      return
    }
    if (requestCode != 701) return
    val callback = pending; pending = null
    val uri = data?.data
    if (resultCode != Activity.RESULT_OK || uri == null) { callback?.success(null); return }
    try {
      val resolver = contentResolver
      var name = "ticket"
      resolver.query(uri, null, null, null, null)?.use { c ->
        if (c.moveToFirst()) { val i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME); if (i >= 0) name = c.getString(i) }
      }
      val mime = resolver.getType(uri) ?: throw Exception("Unknown file type")
      val allowed = if (pickingMedia) listOf("image/jpeg","image/png","image/webp","video/mp4","video/webm") else listOf("image/jpeg","image/png","image/webp","application/pdf")
      if (mime !in allowed) throw Exception("Unsupported file type")
      val bytes = resolver.openInputStream(uri)?.use { input ->
        val output = java.io.ByteArrayOutputStream(); val buf = ByteArray(8192)
        while (true) { val count = input.read(buf); if (count < 0) break
          if (output.size() + count > 20 * 1024 * 1024) throw Exception("File exceeds 20 MB")
          output.write(buf, 0, count)
        }; output.toByteArray()
      } ?: throw Exception("Could not read file")
      callback?.success(mapOf("name" to name, "mimeType" to mime, "bytes" to bytes))
    } catch (e: Exception) { callback?.error("file", e.message, null) }
  }
}
