package app.tocket.tocketapk

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONObject
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

object SessionVault {
  private fun key(): SecretKey {
    val ks = KeyStore.getInstance("AndroidKeyStore"); ks.load(null)
    val existing = ks.getKey("tocket_session", null) as? SecretKey
    if (existing != null) return existing
    val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
    gen.init(KeyGenParameterSpec.Builder("tocket_session", KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
    return gen.generateKey()
  }
  private fun prefs(c: Context) = c.getSharedPreferences("secure_session", Context.MODE_PRIVATE)
  @Synchronized fun read(c: Context): String? {
    val value = prefs(c).getString("value", null) ?: return null
    val bytes = Base64.decode(value, Base64.NO_WRAP)
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, bytes.copyOfRange(0,12)))
    return String(cipher.doFinal(bytes.copyOfRange(12,bytes.size)), Charsets.UTF_8)
  }
  @Synchronized fun write(c: Context, value: String) {
    val cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, key())
    val encrypted = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
    prefs(c).edit().putString("value", Base64.encodeToString(cipher.iv + encrypted, Base64.NO_WRAP)).commit()
  }
  @Synchronized fun rotate(c: Context, previous: String, next: String) {
    val raw = read(c) ?: return
    val session = JSONObject(raw)
    if (session.optString("refreshToken") != previous) return
    session.put("refreshToken", next); write(c, session.toString())
  }
  @Synchronized fun clear(c: Context) { prefs(c).edit().clear().commit() }
}
