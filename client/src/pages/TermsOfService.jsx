import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import KharchLogo from '../components/KharchLogo';

export default function TermsOfService() {
  return (
    <div className="min-h-screen bg-[#fafaf8]">
      {/* Header */}
      <header className="border-b border-emerald-900/10 bg-white/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/landing" className="flex items-center gap-2.5 group">
            <KharchLogo size={28} className="text-emerald-900" />
            <span className="font-display text-lg font-semibold text-emerald-900 italic">KharchAI</span>
          </Link>
          <div className="flex items-center gap-4">
            <Link
              to="/privacy-policy"
              className="text-xs text-slate-500 hover:text-emerald-800 transition-colors font-medium"
            >
              Privacy Policy
            </Link>
            <Link
              to="/landing"
              className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-emerald-800 transition-colors font-medium"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to home
            </Link>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-4xl mx-auto px-6 py-12 md:py-20">
        <div className="mb-12">
          <p className="text-[0.6875rem] uppercase tracking-[0.15em] font-bold text-emerald-700 mb-3">Legal</p>
          <h1 className="font-display text-4xl md:text-5xl font-semibold text-emerald-900 italic leading-tight">
            Terms of Service
          </h1>
          <p className="mt-4 text-sm text-slate-500">
            Last updated: 29 May 2026
          </p>
        </div>

        <article className="prose-custom space-y-10">
          {/* 1. Acceptance of Terms */}
          <section>
            <h2>1. Acceptance of Terms</h2>
            <p>
              By accessing or using KharchAI ("the Service"), you agree to be bound by these
              Terms of Service. If you do not agree to these terms, please do not use the Service.
            </p>
          </section>

          {/* 2. Description of Service */}
          <section>
            <h2>2. Description of Service</h2>
            <p>
              KharchAI is an automated expense tracking tool that uses artificial intelligence
              to parse transaction information from your bank-related emails. To function, the
              Service requires read-only access to your Gmail account via Google OAuth. The
              Service extracts transaction details (amount, merchant, date, payment method) and
              organizes them into a personal expense dashboard with analytics, AI insights, and
              spending projections.
            </p>
          </section>

          {/* 3. User Obligations & Gmail Access */}
          <section>
            <h2>3. User Obligations & Gmail Access</h2>
            <ul>
              <li>
                <strong>Authorization:</strong> By connecting your Gmail account, you grant
                KharchAI permission to access your Gmail account in read-only mode specifically
                to identify and process financial transaction emails. This access can be revoked
                at any time through your{' '}
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Google Account permissions
                </a>.
              </li>
              <li>
                <strong>Accuracy:</strong> While our AI engine is highly accurate, you acknowledge
                that automated extraction may occasionally contain errors. You are responsible
                for reviewing and verifying your transaction data and expense reports.
              </li>
              <li>
                <strong>Account Security:</strong> You are responsible for maintaining the security
                of your account. Do not share your access credentials or allow unauthorized
                individuals to use your account.
              </li>
            </ul>
          </section>

          {/* 4. Subscriptions & Payments */}
          <section>
            <h2>4. Subscriptions & Payments</h2>
            <ul>
              <li>
                <strong>Free Trial:</strong> New users receive a 7-day free trial with full Pro
                features unless they previously deleted their account data from within KharchAI.
                No payment is required during the trial period.
              </li>
              <li>
                <strong>Paid Plans:</strong> After the trial, continued access requires a Plus or
                Pro subscription. Payments are processed securely through Razorpay.
              </li>
              <li>
                <strong>Cancellation:</strong> You may cancel your subscription at any time from
                the Settings page. Upon cancellation, you retain access until the end of your
                current billing period. No refunds are provided for partial billing periods.
              </li>
              <li>
                <strong>Plan Changes:</strong> You may upgrade or downgrade your plan at any time.
                Changes take effect on your next billing cycle.
              </li>
              <li>
                <strong>Account Deletion and Subscription Impact:</strong> If you choose "Delete All My Data"
                in Settings, your app data is permanently deleted and your active subscription is ended immediately.
                If you later sign in again with the same Google account, you may be treated as a non-trial user.
              </li>
            </ul>
          </section>

          {/* 5. Prohibited Uses */}
          <section>
            <h2>5. Prohibited Uses</h2>
            <p>You agree not to:</p>
            <ul>
              <li>Use KharchAI for any illegal activities or to attempt to gain unauthorized access to other users' data.</li>
              <li>Abuse the AI engine by submitting non-financial data, spam, or malicious content.</li>
              <li>Attempt to reverse-engineer, decompile, or otherwise extract the source code of the Service.</li>
              <li>Use automated scripts or bots to access the Service in a manner that exceeds reasonable usage.</li>
              <li>Resell, sublicense, or redistribute access to the Service without prior written consent.</li>
            </ul>
          </section>

          {/* 6. Intellectual Property */}
          <section>
            <h2>6. Intellectual Property</h2>
            <p>
              All content, features, and functionality of KharchAI — including but not limited to
              the AI engine, design, logos, and software — are owned by KharchAI and protected
              by applicable intellectual property laws. Your transaction data remains yours; we
              claim no ownership over it.
            </p>
          </section>

          {/* 7. Limitation of Liability */}
          <section>
            <h2>7. Limitation of Liability</h2>
            <p>
              KharchAI provides the Service "as is" and "as available" without warranties of any
              kind, either express or implied. Specifically:
            </p>
            <ul>
              <li>We are not responsible for any financial decisions made based on the data provided by the Service.</li>
              <li>We are not a financial institution, bank, or licensed investment advisor.</li>
              <li>We do not guarantee uninterrupted or error-free operation of the Service.</li>
              <li>Our total liability to you for any claims arising from your use of the Service shall not exceed the amount you paid us in the 12 months preceding the claim.</li>
            </ul>
          </section>

          {/* 8. Termination */}
          <section>
            <h2>8. Termination</h2>
            <p>
              You may disconnect your Gmail account or delete your KharchAI account at any time
              from the Settings page. We reserve the right to suspend or terminate accounts that
              violate these Terms of Service, with or without prior notice. Upon termination, your
              data will be handled in accordance with our{' '}
              <Link to="/privacy-policy" className="font-semibold">
                Privacy Policy
              </Link>.
            </p>
          </section>

          {/* 9. Governing Law */}
          <section>
            <h2>9. Governing Law</h2>
            <p>
              These Terms shall be governed by and construed in accordance with the laws of India.
              Any disputes arising from these Terms or your use of the Service shall be subject to
              the exclusive jurisdiction of the courts in New Delhi, India.
            </p>
          </section>

          {/* 10. Changes to Terms */}
          <section>
            <h2>10. Changes to Terms</h2>
            <p>
              We may update these Terms of Service from time to time. We will notify you of
              significant changes via the email address associated with your account and by
              updating the "Last updated" date on this page. Your continued use of KharchAI
              after changes are posted constitutes acceptance of the revised terms.
            </p>
          </section>

          {/* 11. Contact Us */}
          <section>
            <h2>11. Contact Us</h2>
            <p>For questions about these Terms of Service, please contact us at:</p>
            <p>
              <a href="mailto:goyalharshit0402@gmail.com" className="font-semibold">
                goyalharshit0402@gmail.com
              </a>
            </p>
          </section>
        </article>
      </main>

      {/* Footer */}
      <footer className="border-t border-emerald-900/10 py-8">
        <div className="max-w-4xl mx-auto px-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KharchLogo size={20} className="text-emerald-900" />
            <span className="text-xs text-slate-500">&copy; {new Date().getFullYear()} KharchAI. All rights reserved.</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/privacy-policy" className="text-xs text-slate-500 hover:text-emerald-800 transition-colors">
              Privacy Policy
            </Link>
            <Link to="/landing" className="text-xs text-slate-500 hover:text-emerald-800 transition-colors">
              Home
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
