package app.tocket.tocketapk

import android.app.Activity
import android.content.Intent
import android.provider.OpenableColumns
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class MainActivity : FlutterActivity() {
  private var pending: MethodChannel.Result? = null
  private var googlePending: MethodChannel.Result? = null
  private var googleVerifier: String? = null
  private fun key(): SecretKey {
    val ks = KeyStore.getInstance("AndroidKeyStore"); ks.load(null)
    val existing = ks.getKey("tocket_session", null) as? SecretKey
    if (existing != null) return existing
    val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
    gen.init(KeyGenParameterSpec.Builder("tocket_session", KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
    return gen.generateKey()
  }
  override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
    super.configureFlutterEngine(flutterEngine)
    MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "app.tocket/device").setMethodCallHandler { call, result ->
      val prefs = getSharedPreferences("secure_session", MODE_PRIVATE)
      try {
        when (call.method) {
          "saveSession" -> {
            val c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.ENCRYPT_MODE, key())
            val encrypted = c.doFinal((call.arguments as String).toByteArray(Charsets.UTF_8))
            prefs.edit().putString("value", Base64.encodeToString(c.iv + encrypted, Base64.NO_WRAP)).apply(); result.success(true)
          }
          "loadSession" -> {
            val value = prefs.getString("value", null)
            if (value == null) result.success(null) else {
              val bytes = Base64.decode(value, Base64.NO_WRAP)
              val c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, bytes.copyOfRange(0,12)))
              result.success(String(c.doFinal(bytes.copyOfRange(12,bytes.size)), Charsets.UTF_8))
            }
          }
          "clearSession" -> { prefs.edit().clear().apply(); result.success(true) }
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
          "pickFile" -> {
            if (pending != null) { result.error("busy", "File picker is open", null) } else {
              pending = result
              val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE); type = "*/*"
                putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/jpeg","image/png","image/webp","application/pdf"))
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
    val uri = intent.data ?: return
    if (uri.scheme != "tocket" || uri.host != "auth") return
    val code = uri.getQueryParameter("code")
    val callback = googlePending; val verifier = googleVerifier
    googlePending = null; googleVerifier = null
    if (code != null && code.matches(Regex("[a-f0-9]{64}")) && verifier != null) callback?.success(mapOf("code" to code, "verifier" to verifier))
    else callback?.error("cancelled", "Sign-in cancelled. Please try again.", null)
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
      if (mime !in listOf("image/jpeg","image/png","image/webp","application/pdf")) throw Exception("Unsupported file type")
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
