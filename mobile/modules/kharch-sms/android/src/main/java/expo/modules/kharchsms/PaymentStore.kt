package expo.modules.kharchsms

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** Small persistent queue so alerts caught while the JS app is closed are not lost. */
object PaymentStore {
  private const val PREFS = "kharch_sms_queue"
  private const val KEY = "items"
  private const val MAX_ITEMS = 500

  /** Set by the module while JS is listening. */
  @Volatile var liveListener: ((Map<String, Any?>) -> Unit)? = null

  fun emitOrQueue(context: Context, item: Map<String, Any?>) {
    val listener = liveListener
    if (listener != null) {
      listener(item)
      return
    }
    synchronized(this) {
      val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val arr = JSONArray(prefs.getString(KEY, "[]"))
      arr.put(JSONObject(item))
      val trimmed = if (arr.length() > MAX_ITEMS) {
        JSONArray().also { out ->
          for (i in arr.length() - MAX_ITEMS until arr.length()) out.put(arr.get(i))
        }
      } else arr
      prefs.edit().putString(KEY, trimmed.toString()).apply()
    }
  }

  fun drain(context: Context): List<Map<String, Any?>> = synchronized(this) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val arr = JSONArray(prefs.getString(KEY, "[]"))
    prefs.edit().putString(KEY, "[]").apply()
    (0 until arr.length()).map { i ->
      val o = arr.getJSONObject(i)
      mapOf(
        "id" to o.optString("id"),
        "sender" to o.optString("sender"),
        "body" to o.optString("body"),
        "timestamp" to o.optDouble("timestamp"),
        "source" to o.optString("source"),
        "app" to o.optString("app")
      )
    }
  }
}
