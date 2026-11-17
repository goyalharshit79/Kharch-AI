package expo.modules.kharchsms

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.provider.Settings
import android.provider.Telephony
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.os.bundleOf
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class KharchSmsModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context is not available" }

  private var smsReceiver: BroadcastReceiver? = null

  private fun granted(permission: String) =
    ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED

  private fun declared(permission: String): Boolean = try {
    @Suppress("DEPRECATION")
    val info = context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS)
    info.requestedPermissions?.contains(permission) == true
  } catch (e: Exception) {
    false
  }

  private fun emit(item: Map<String, Any?>) {
    sendEvent(
      "onPaymentMessage",
      bundleOf(
        "id" to item["id"],
        "sender" to item["sender"],
        "body" to item["body"],
        "timestamp" to item["timestamp"],
        "source" to item["source"],
        "app" to item["app"]
      )
    )
  }

  override fun definition() = ModuleDefinition {
    Name("KharchSms")

    Events("onPaymentMessage")

    /** True only in builds made with KHARCH_SMS_PERMISSION=1. */
    Function("isSmsReadingAvailable") {
      declared(Manifest.permission.READ_SMS)
    }

    Function("hasSmsPermission") {
      granted(Manifest.permission.READ_SMS)
    }

    Function("isNotificationAccessGranted") {
      NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName)
    }

    Function("openNotificationAccessSettings") {
      val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    /** Financial-looking inbox messages newer than sinceMs, newest first. */
    AsyncFunction("readSmsInbox") { sinceMs: Double, limit: Int ->
      if (!granted(Manifest.permission.READ_SMS)) {
        throw SecurityException("READ_SMS not granted")
      }
      val out = mutableListOf<Map<String, Any?>>()
      val projection = arrayOf(
        Telephony.Sms._ID, Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE
      )
      context.contentResolver.query(
        Telephony.Sms.Inbox.CONTENT_URI,
        projection,
        "${Telephony.Sms.DATE} > ?",
        arrayOf(sinceMs.toLong().toString()),
        "${Telephony.Sms.DATE} DESC"
      )?.use { c ->
        val iId = c.getColumnIndexOrThrow(Telephony.Sms._ID)
        val iAddr = c.getColumnIndexOrThrow(Telephony.Sms.ADDRESS)
        val iBody = c.getColumnIndexOrThrow(Telephony.Sms.BODY)
        val iDate = c.getColumnIndexOrThrow(Telephony.Sms.DATE)
        while (c.moveToNext() && out.size < limit) {
          val body = c.getString(iBody)
          if (!FinancialFilter.isCandidate(body)) continue
          out.add(
            mapOf(
              "id" to "s:${c.getLong(iId)}",
              "sender" to c.getString(iAddr),
              "body" to body,
              "timestamp" to c.getLong(iDate).toDouble(),
              "source" to "sms",
              "app" to null
            )
          )
        }
      }
      out
    }

    /** Alerts caught by the notification listener while the app was closed. */
    AsyncFunction("drainQueuedMessages") {
      PaymentStore.drain(context)
    }

    OnStartObserving("onPaymentMessage") {
      PaymentStore.liveListener = { item -> emit(item) }
      if (granted(Manifest.permission.RECEIVE_SMS) && smsReceiver == null) {
        val receiver = object : BroadcastReceiver() {
          override fun onReceive(ctx: Context, intent: Intent) {
            val parts = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
            if (parts.isEmpty()) return
            val body = parts.joinToString("") { it.messageBody ?: "" }
            if (!FinancialFilter.isCandidate(body)) return
            val ts = parts[0].timestampMillis
            emit(
              mapOf(
                "id" to "r:${parts[0].originatingAddress}:$ts:${body.hashCode()}",
                "sender" to parts[0].originatingAddress,
                "body" to body,
                "timestamp" to ts.toDouble(),
                "source" to "sms",
                "app" to null
              )
            )
          }
        }
        ContextCompat.registerReceiver(
          context,
          receiver,
          IntentFilter(Telephony.Sms.Intents.SMS_RECEIVED_ACTION),
          ContextCompat.RECEIVER_EXPORTED
        )
        smsReceiver = receiver
      }
    }

    OnStopObserving("onPaymentMessage") {
      PaymentStore.liveListener = null
      smsReceiver?.let { runCatching { context.unregisterReceiver(it) } }
      smsReceiver = null
    }
  }
}
