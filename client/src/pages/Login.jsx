import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, ArrowRight } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function Login() {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleGoogleLogin = async () => {
    setError('');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
        scopes: 'https://www.googleapis.com/auth/gmail.readonly',
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    });
    if (error) {
      setError(error.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: name } },
        });
        if (error) throw error;
      }
      // Session is handled by App.jsx onAuthStateChange — it will redirect to dashboard
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background-light flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-10">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-10 h-10 bg-primary flex items-center justify-center">
              <Shield className="w-5 h-5 text-surface" />
            </div>
            <h1 className="text-3xl font-display font-medium italic text-pure-black">ExecutiveEdge</h1>
          </div>
          <p className="text-text-muted text-[10px] uppercase tracking-[0.3em] font-mono">Financial Command Center</p>
        </div>

        {/* Main Card */}
        <div className="bg-surface border-2 border-pure-black p-8">
          <h2 className="text-lg font-display font-medium italic text-pure-black mb-8 flex items-center gap-2">
            <span className="w-2 h-2 bg-primary inline-block" />
            {isLogin ? 'Initialize Session' : 'Request Access'}
          </h2>

          {/* Google OAuth */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-3 border-2 border-pure-black py-3 px-4 text-[10px] uppercase font-bold tracking-widest hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Continue with Google
          </button>

          {/* Divider */}
          <div className="flex items-center gap-4 my-6">
            <div className="flex-1 h-[2px] bg-pure-black/10" />
            <span className="text-[9px] uppercase tracking-widest text-text-muted font-mono">or</span>
            <div className="flex-1 h-[2px] bg-pure-black/10" />
          </div>

          {/* Email/Password Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {!isLogin && (
              <div>
                <label className="block text-[10px] font-mono uppercase tracking-widest text-text-muted mb-2">
                  Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full border-2 border-border-color bg-background-light px-4 py-3 text-sm text-text-main font-sans focus:outline-none focus:border-pure-black transition-colors"
                  placeholder="Alex Morgan"
                  required={!isLogin}
                />
              </div>
            )}

            <div>
              <label className="block text-[10px] font-mono uppercase tracking-widest text-text-muted mb-2">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border-2 border-border-color bg-background-light px-4 py-3 text-sm text-text-main font-sans focus:outline-none focus:border-pure-black transition-colors"
                placeholder="executive@corp.com"
                required
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase tracking-widest text-text-muted mb-2">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border-2 border-border-color bg-background-light px-4 py-3 text-sm text-text-main font-mono tracking-widest focus:outline-none focus:border-pure-black transition-colors"
                placeholder="••••••••"
                required
              />
            </div>

            {error && (
              <div className="px-4 py-3 bg-red-50 border-2 border-red-500/30">
                <p className="text-[10px] text-red-600 font-mono uppercase tracking-wide text-center">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-pure-black text-surface py-3 text-[10px] uppercase font-bold tracking-widest hover:bg-pure-black/90 transition-all flex items-center justify-center gap-2 group disabled:opacity-60 disabled:cursor-not-allowed mt-2"
            >
              {isLoading ? (
                <span className="w-4 h-4 border-2 border-surface/30 border-t-surface rounded-full animate-spin" />
              ) : (
                <>
                  {isLogin ? 'Authenticate' : 'Create Account'}
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

          {/* Toggle */}
          <div className="mt-6 pt-6 border-t-2 border-border-color text-center">
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setError('');
              }}
              className="text-[10px] text-text-muted hover:text-primary transition-colors font-mono uppercase tracking-widest"
            >
              {isLogin ? "Don't have access? Request clearance" : 'Already cleared? Initialize session'}
            </button>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center mt-6 text-[9px] text-text-muted font-mono uppercase tracking-widest">
          System Status: <span className="text-primary font-bold">Online</span>
        </p>
      </div>
    </div>
  );
}
