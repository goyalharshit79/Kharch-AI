import { useState } from 'react';
import { IndianRupee } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function Login() {
  const [error, setError] = useState('');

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

  return (
    <div className="min-h-screen bg-background-light flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-10">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-10 h-10 bg-pure-black flex items-center justify-center relative overflow-hidden">
              <IndianRupee className="w-5 h-5 text-primary" />
              <div className="absolute top-0 right-0 w-2.5 h-2.5 bg-primary" />
            </div>
            <div className="flex items-baseline gap-0.5">
              <span className="text-3xl font-display font-semibold tracking-tight text-pure-black">Kharch</span>
              <span className="text-3xl font-display font-semibold tracking-tight text-primary">AI</span>
            </div>
          </div>
          <p className="text-text-muted text-[10px] uppercase tracking-[0.3em] font-mono">Know where it went</p>
        </div>

        {/* Main Card */}
        <div className="bg-surface border-2 border-pure-black p-8">
          <h2 className="text-lg font-display font-medium italic text-pure-black mb-8 flex items-center gap-2">
            <span className="w-2 h-2 bg-primary inline-block" />
            Sign In
          </h2>

          <p className="text-[10px] font-mono uppercase tracking-widest text-text-muted text-center mb-6">
            Connect your Google account to get started
          </p>

          {/* Google OAuth */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-3 bg-pure-black text-surface border-2 border-pure-black py-4 px-4 text-[10px] uppercase font-bold tracking-widest hover:shadow-[4px_4px_0px_0px_rgba(14,216,159,1)] transition-all"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Continue with Google
          </button>

          {error && (
            <div className="mt-6 px-4 py-3 bg-red-50 border-2 border-red-500/30">
              <p className="text-[10px] text-red-600 font-mono uppercase tracking-wide text-center">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <p className="text-center mt-6 text-[9px] text-text-muted font-mono uppercase tracking-widest">
          System Status: <span className="text-primary font-bold">Online</span>
        </p>
      </div>
    </div>
  );
}
