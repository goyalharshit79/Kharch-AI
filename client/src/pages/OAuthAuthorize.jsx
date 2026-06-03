import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { fetchWithAuth } from '../lib/api';

export default function OAuthAuthorize({ session }) {
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');

  const params = useMemo(() => {
    const search = new URLSearchParams(window.location.search);
    return Object.fromEntries(search.entries());
  }, []);

  useEffect(() => {
    if (!session || status !== 'idle') return;

    async function approve() {
      setStatus('approving');
      setError('');
      try {
        const result = await fetchWithAuth('/oauth/authorize', {
          method: 'POST',
          body: JSON.stringify(params),
        });
        if (!result?.redirect_url) {
          throw new Error('OAuth authorization did not return a redirect URL.');
        }
        setStatus('approved');
        window.location.href = result.redirect_url;
      } catch (err) {
        setStatus('error');
        setError(err.message || 'Could not authorize this MCP client.');
      }
    }

    approve();
  }, [params, session, status]);

  const handleLogin = async () => {
    setError('');
    const { error: loginError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.href,
        scopes: 'https://www.googleapis.com/auth/gmail.readonly',
        queryParams: { access_type: 'offline', prompt: 'consent' },
      },
    });
    if (loginError) setError(loginError.message);
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_#dff8ec,_transparent_34%),linear-gradient(135deg,_#f8faf5,_#e9f5ee_48%,_#f9f3df)] flex items-center justify-center px-6 text-slate-900">
      <div className="w-full max-w-lg bg-white/80 backdrop-blur-xl border border-emerald-900/10 shadow-2xl shadow-emerald-900/10 p-8">
        <div className="w-12 h-12 bg-emerald-100 text-emerald-700 flex items-center justify-center mb-6">
          <ShieldCheck className="w-6 h-6" />
        </div>

        <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700 mb-3">
          KharchAI MCP Authorization
        </p>
        <h1 className="font-serif text-3xl font-bold text-slate-950 mb-3">
          Connect KharchAI to your MCP client
        </h1>
        <p className="text-sm leading-6 text-slate-600 mb-6">
          Your AI app is requesting access to KharchAI MCP tools so it can help
          with your expenses using your authenticated account. Access is limited
          to your KharchAI data and is revoked if you delete your KharchAI data.
        </p>

        {session ? (
          <div className="border border-emerald-900/10 bg-emerald-50/70 p-4 flex gap-3">
            {status === 'approved' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 mt-0.5" />
            ) : (
              <Loader2 className="w-5 h-5 text-emerald-700 mt-0.5 animate-spin" />
            )}
            <div>
              <p className="text-sm font-bold text-emerald-950">
                {status === 'approved' ? 'Authorized' : 'Authorizing securely...'}
              </p>
              <p className="text-xs text-emerald-800 mt-1">
                Signed in as {session.user?.email || 'your KharchAI account'}.
              </p>
            </div>
          </div>
        ) : (
          <button
            onClick={handleLogin}
            className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-3 transition-colors"
          >
            Sign in with Google to continue
          </button>
        )}

        {error && (
          <div className="mt-5 border border-red-200 bg-red-50 text-red-700 text-sm p-4">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
