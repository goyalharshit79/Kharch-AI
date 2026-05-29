import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import KharchLogo from '../components/KharchLogo';

export default function PrivacyPolicy() {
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
              to="/terms-of-service"
              className="text-xs text-slate-500 hover:text-emerald-800 transition-colors font-medium"
            >
              Terms of Service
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
            Privacy Policy
          </h1>
          <p className="mt-4 text-sm text-slate-500">
            Last updated: 29 May 2026
          </p>
        </div>

        <article className="prose-custom space-y-10">
          {/* 1. Introduction */}
          <section>
            <h2>1. Introduction</h2>
            <p>
              KharchAI ("we," "our," or "us") provides an automated expense tracking service.
              This Privacy Policy describes how we collect, use, and protect your data when you
              connect your Gmail account to our service via Google OAuth.
            </p>
          </section>

          {/* 2. Information We Collect */}
          <section>
            <h2>2. Information We Collect</h2>
            <p>To provide automated expense tracking, we request access to:</p>
            <ul>
              <li>
                <strong>Google User Data:</strong> Your email address and basic profile information
                (name, profile picture) for account creation and identification.
              </li>
              <li>
                <strong>Gmail Read-Only Access:</strong> We use the <code>gmail.readonly</code> scope
                to scan emails from financial institutions — including banks, credit card issuers,
                UPI apps, and digital wallets — to extract transaction data.
              </li>
              <li>
                <strong>Payment Data:</strong> For paid subscriptions, payment processing is handled by Razorpay.
                We do not store your full card or bank credentials on KharchAI servers.
              </li>
            </ul>
          </section>

          {/* 3. How We Use Your Data (Limited Use) */}
          <section>
            <h2>3. How We Use Your Data (Limited Use)</h2>
            <p>
              Our use of information received from Gmail APIs will adhere to the{' '}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noopener noreferrer"
              >
                Google API Services User Data Policy
              </a>
              , including the Limited Use requirements.
            </p>
            <ul>
              <li>
                <strong>Purpose:</strong> We only read emails to identify transaction details
                (amount, merchant, date, payment method) to populate your expense dashboard.
                We do not read, process, or store personal, non-financial emails.
              </li>
              <li>
                <strong>No Selling:</strong> We do not sell your Gmail data to any third parties.
              </li>
              <li>
                <strong>No Advertising:</strong> We do not use your Gmail data to serve, target,
                or personalize advertisements.
              </li>
              <li>
                <strong>No Human Review:</strong> No human at KharchAI reads your emails. The
                entire process is fully automated by our AI engine. In the event you contact
                support and explicitly grant permission, a support agent may view specific
                transaction data (never raw email content) to resolve your issue.
              </li>
              <li>
                <strong>No Transfer for Advertising or Sale:</strong> We do not transfer Google user
                data to third parties for advertising purposes, data brokering, or resale.
              </li>
            </ul>
          </section>

          {/* 4. Data Storage and AI Processing */}
          <section>
            <h2>4. Data Storage and AI Processing</h2>
            <ul>
              <li>
                <strong>AI Capabilities:</strong> We use Google Vertex AI (Gemini) to parse and
                classify transaction text extracted from emails. Data sent to this provider is
                encrypted in transit and at rest, and is not used by them to train their global
                models.
              </li>
              <li>
                <strong>Storage:</strong> We store only the extracted transaction data (amount,
                merchant, category, date, payment method) in our secure database hosted on
                Supabase. We do not store a permanent copy of your email body or any
                non-financial email content.
              </li>
              <li>
                <strong>Security:</strong> All data is encrypted in transit (TLS 1.2+) and at rest.
                Access to production systems is restricted to essential personnel with
                role-based access controls.
              </li>
            </ul>
          </section>

          {/* 5. Data Retention and Deletion */}
          <section>
            <h2>5. Data Retention and Deletion</h2>
            <p>
              You can disconnect your Gmail account or delete your KharchAI account at any time
              from the Settings page. Account deletion is irreversible. Upon account deletion:
            </p>
            <ul>
              <li>All associated Google OAuth tokens stored by KharchAI are removed from our systems.</li>
              <li>Your active KharchAI subscription is ended immediately as part of deletion.</li>
              <li>You are marked as a previously-deleted user so a new free trial is not re-issued on relogin.</li>
              <li>All extracted transaction history and app profile data are deleted from active systems.</li>
              <li>Limited backup/log retention may continue for security, fraud-prevention, or legal compliance windows and is deleted according to internal retention schedules.</li>
            </ul>
          </section>

          {/* 6. Data Sharing */}
          <section>
            <h2>6. Data Sharing</h2>
            <p>
              We do not share your personal data or Gmail data with any third parties, except:
            </p>
            <ul>
              <li>
                <strong>AI Processing:</strong> Transaction text is sent to Google Vertex AI for
                classification. This data is processed under Google's data processing terms and
                is not retained by the AI provider.
              </li>
              <li>
                <strong>Infrastructure Providers:</strong> We use Supabase for database hosting
                and Vercel for application hosting. These providers process data under strict
                data processing agreements.
              </li>
              <li>
                <strong>Legal Requirements:</strong> We may disclose data if required by law,
                regulation, or valid legal process.
              </li>
            </ul>
          </section>

          {/* 7. Your Rights */}
          <section>
            <h2>7. Your Rights</h2>
            <p>You have the right to:</p>
            <ul>
              <li>Access the personal data we hold about you.</li>
              <li>Request correction of inaccurate data.</li>
              <li>Request deletion of your account and all associated data.</li>
              <li>Request support-led deletion assistance by contacting us at the email below.</li>
              <li>Revoke Gmail access at any time through your{' '}
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Google Account permissions
                </a>.
              </li>
              <li>Export your transaction data from the app where available.</li>
            </ul>
          </section>

          {/* 8. Changes to This Policy */}
          <section>
            <h2>8. Changes to This Policy</h2>
            <p>
              We may update this Privacy Policy from time to time. We will notify you of any
              material changes by posting the updated policy on this page and updating the
              "Last updated" date. Your continued use of KharchAI after changes are posted
              constitutes acceptance of the revised policy.
            </p>
          </section>

          {/* 9. Contact Us */}
          <section>
            <h2>9. Contact Us</h2>
            <p>For privacy concerns or data requests, please contact us at:</p>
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
            <Link to="/terms-of-service" className="text-xs text-slate-500 hover:text-emerald-800 transition-colors">
              Terms of Service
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
