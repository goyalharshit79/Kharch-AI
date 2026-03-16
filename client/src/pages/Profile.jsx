import { User, CreditCard, ExternalLink, LogOut } from 'lucide-react';

export default function Profile() {
  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-8 scrollbar-hide">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b-2 border-pure-black pb-6">
        <div>
          <h2 className="text-3xl md:text-4xl font-display font-medium text-pure-black italic">Account Settings</h2>
          <p className="text-text-muted text-[10px] md:text-xs uppercase tracking-[0.2em] mt-2 font-medium">Manage your executive profile</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* User Details */}
        <div className="lg:col-span-2 space-y-8">
          <section className="bg-surface border-2 border-pure-black p-6 md:p-8">
            <h3 className="text-xs uppercase tracking-widest font-bold mb-8 flex items-center gap-2">
              <User className="w-4 h-4" />
              User Details
            </h3>
            <div className="flex flex-col md:flex-row items-start md:items-center gap-8">
              <div 
                className="w-24 h-24 md:w-32 md:h-32 bg-center bg-no-repeat bg-cover border-2 border-pure-black grayscale"
                style={{ backgroundImage: 'url("https://lh3.googleusercontent.com/aida-public/AB6AXuCGCtRC8ydSO51dIlWIRy2v-qbJsDqrgEsfD3gPKsioyAOTCId4s4bEoSCm4xgCMe_7k--Nvzld3j9qpd8w0vGzLkNhZgp5D-p5RF7OyRvsWaZnioLelEIC4IDqIQSYGxAXyuAWH8rb8GnGWjyoTxjGetxXldKjSTWmMZzmYsGxrp8nfhgbYJq_rorcGkZXyQEU0FFalUUta2CQl84Fk0-QnRL86zWY2fBQkLF1Z8-FFUkTkqdZECUNpQZOjR0PD3LTJGvbpXEV1Qaf")' }}
              />
              <div className="space-y-4 flex-1 w-full">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-text-muted">Full Name</label>
                    <p className="text-sm font-medium border-b border-border-color pb-2">Editorial Executive</p>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-text-muted">Email Address</label>
                    <p className="text-sm font-medium border-b border-border-color pb-2">executive@editorialedge.com</p>
                  </div>
                </div>
                <button className="text-[10px] uppercase font-bold tracking-widest text-primary hover:underline">
                  Edit Profile Information
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Sidebar Info */}
        <div className="space-y-8">
          <section className="bg-primary p-8 text-surface">
            <h3 className="text-xs uppercase tracking-widest font-bold mb-6 flex items-center gap-2">
              <CreditCard className="w-4 h-4" />
              Current Plan
            </h3>
            <div className="space-y-4">
              <div>
                <p className="text-2xl font-display italic">Editorial Premium</p>
                <p className="text-[10px] uppercase tracking-widest opacity-70 mt-1">Billed Annually</p>
              </div>
              <div className="pt-4 border-t border-surface/20">
                <p className="text-[10px] uppercase tracking-widest opacity-70">Next Renewal</p>
                <p className="text-sm font-medium">January 12, 2027</p>
              </div>
              <div className="space-y-3 pt-6">
                <button className="w-full py-3 bg-surface text-primary text-[10px] uppercase font-bold tracking-widest hover:bg-opacity-90 transition-all">
                  Upgrade Plan
                </button>
                <button className="w-full py-3 border border-surface/30 text-[10px] uppercase font-bold tracking-widest hover:bg-surface hover:text-primary transition-all">
                  Cancel Subscription
                </button>
              </div>
            </div>
          </section>

          <section className="bg-background-light border-2 border-pure-black p-6">
            <h3 className="text-[10px] uppercase tracking-widest font-bold mb-4">Support</h3>
            <div className="space-y-4">
              <p className="text-xs text-text-main leading-relaxed">
                For assistance, please reach out to our support team at:<br/>
                <a href="mailto:support@editorialedge.com" className="font-bold hover:text-primary transition-colors">support@editorialedge.com</a>
              </p>
              <div className="pt-4 border-t border-border-color">
                <button className="flex items-center gap-2 text-xs text-red-600 font-bold hover:underline">
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
