package expo.modules.kharchsms

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Runs when the user grants "Notification access". Catches bank/UPI SMS notifications
 * (and payment-app notifications) as they arrive. No READ_SMS permission involved.
 */
class PaymentNotificationListener : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    sbn ?: return
    if (sbn.packageName == packageName) return
    val n = sbn.notification ?: return
    // Skip group summaries ("3 new messages"); the individual notifications carry the text.
    if (n.flags and Notification.FLAG_GROUP_SUMMARY != 0) return

    val extras = n.extras ?: return
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
    val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()
    val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()
    val body = (bigText ?: text ?: "").trim()
    if (!FinancialFilter.isCandidate(body)) return

    PaymentStore.emitOrQueue(
      applicationContext,
      mapOf(
        "id" to "n:${sbn.packageName}:${sbn.postTime}:${body.hashCode()}",
        "sender" to title,
        "body" to body,
        "timestamp" to sbn.postTime.toDouble(),
        "source" to "notification",
        "app" to sbn.packageName
      )
    )
  }
}
