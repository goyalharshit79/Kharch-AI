import { User, CreditCard, LogOut } from 'lucide-react';
import { useState, useEffect } from 'react';
import { fetchWithAuth } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useNavigate } from 'react-router-dom';

export default function Profile() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    async function loadProfile() {
      // Try backend API first
      try {
        const data = await fetchWithAuth('/profile');
        if (data) { setUser(data); setLoading(false); return; }
      } catch (error) {
        console.error('Failed to load profile from API:', error);
      }

      // Fallback: build profile from Supabase auth session
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          const u = session.user;
          setUser({
            id: u.id,
            email: u.email,
            name: u.user_metadata?.full_name || u.user_metadata?.name || '',
            full_name: u.user_metadata?.full_name || u.user_metadata?.name || '',
            avatar_url: u.user_metadata?.avatar_url || u.user_metadata?.picture || '',
            company: null,
            role: null,
            plan: 'Executive Basic',
            plan_billing: 'monthly',
            plan_renews: null,
          });
          setLoading(false);
          return;
        }
      } catch {}

      // Last resort: localStorage cache
      const cached = localStorage.getItem('ee_user');
      if (cached) {
        try { setUser(JSON.parse(cached)); } catch {}
      }
      setLoading(false);
    }
    loadProfile();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('ee_token');
    localStorage.removeItem('ee_user');
    localStorage.removeItem('ee_provider_token');
    localStorage.removeItem('ee_provider_refresh_token');
    navigate('/login');
  };

  if (loading) {
    return <div className="p-8 text-center text-text-muted">Loading profile...</div>;
  }

  if (!user) {
    return <div className="p-8 text-center text-red-500">Failed to load profile data.</div>;
  }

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
              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.name || 'Avatar'}
                  referrerPolicy="no-referrer"
                  className="w-24 h-24 md:w-32 md:h-32 border-2 border-pure-black object-cover"
                />
              ) : (
                <div className="w-24 h-24 md:w-32 md:h-32 border-2 border-pure-black bg-gray-200 flex items-center justify-center text-4xl font-bold text-gray-500 uppercase">
                  {(user.name || user.email || '?').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="space-y-4 flex-1 w-full">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-text-muted">Full Name</label>
                    <p className="text-sm font-medium border-b border-border-color pb-2">{user.name || user.full_name || 'Not provided'}</p>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-text-muted">Email Address</label>
                    <p className="text-sm font-medium border-b border-border-color pb-2">{user.email || 'Not provided'}</p>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-text-muted">Company</label>
                    <p className="text-sm font-medium border-b border-border-color pb-2">{user.company || 'Not provided'}</p>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-text-muted">Role</label>
                    <p className="text-sm font-medium border-b border-border-color pb-2">{user.role || 'Not provided'}</p>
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
                <p className="text-2xl font-display italic cursor-default">{user.plan || (user.tier === 'premium' ? 'Executive Premium' : 'Executive Basic')}</p>
                <p className="text-[10px] uppercase tracking-widest opacity-70 mt-1">Billed {user.plan_billing || 'Annually'}</p>
              </div>
              <div className="pt-4 border-t border-surface/20">
                <p className="text-[10px] uppercase tracking-widest opacity-70">Next Renewal</p>
                <p className="text-sm font-medium">{user.plan_renews || 'Not set'}</p>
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
                <a href="mailto:support@executiveedge.com" className="font-bold hover:text-primary transition-colors">support@executiveedge.com</a>
              </p>
              <div className="pt-4 border-t border-border-color">
                <button 
                  onClick={handleLogout}
                  className="flex items-center gap-2 text-xs text-red-600 font-bold hover:underline"
                >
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
