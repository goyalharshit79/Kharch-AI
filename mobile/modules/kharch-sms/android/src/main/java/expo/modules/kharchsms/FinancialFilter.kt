package expo.modules.kharchsms

/**
 * Cheap first-pass filter run on the device before any text reaches JavaScript.
 * Only messages that look like a money movement pass. OTPs are dropped,
 * so personal SMS never leave the native layer.
 */
object FinancialFilter {
  private val currency = Regex("(?i)(rs\\.?|inr|₹|rupees)\\s*[0-9]")
  private val currencyAfter = Regex("(?i)[0-9][0-9,]*(\\.[0-9]{1,2})?\\s*(rs|inr|₹)")
  private val action = Regex(
    "(?i)\\b(debited|credited|spent|paid|sent|received|withdrawn|withdrawal|transferred|deducted|charged|purchase|txn|transaction|refund(ed)?|reversed|upi)\\b"
  )
  private val otp = Regex("(?i)\\b(otp|one[\\s-]?time[\\s-]?password|verification code)\\b")

  fun isCandidate(text: String?): Boolean {
    if (text.isNullOrBlank() || text.length > 1200) return false
    if (otp.containsMatchIn(text)) return false
    val hasAmount = currency.containsMatchIn(text) || currencyAfter.containsMatchIn(text)
    return hasAmount && action.containsMatchIn(text)
  }
}
