import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { supabase } from './lib/supabase';
import { EmailSyncProvider } from './contexts/EmailSyncContext';
import Layout from './components/Layout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Ledger from './pages/Ledger.jsx';
import AiInsights from './pages/AiInsights.jsx';
import Profile from './pages/Profile.jsx';
import Login from './pages/Login.jsx';

function ProtectedRoute({ session }) {
  if (!session) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}

function LoadingScreen() {
  return (
    <div className="h-screen flex items-center justify-center bg-background-light">
      <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(undefined); // undefined = still loading

  useEffect(() => {
    // onAuthStateChange fires for INITIAL_SESSION, SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED.
    // The INITIAL_SESSION event handles the OAuth URL hash automatically,
    // so we don't need a separate getSession() call.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        if (newSession) {
          syncSessionToLocalStorage(newSession);
        } else {
          localStorage.removeItem('ee_token');
          localStorage.removeItem('ee_user');
          localStorage.removeItem('ee_provider_token');
          localStorage.removeItem('ee_provider_refresh_token');
        }
        setSession(newSession);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  // Still initializing — don't render routes yet
  if (session === undefined) {
    return <LoadingScreen />;
  }

  return (
    <BrowserRouter>
      <EmailSyncProvider>
        <Routes>
          <Route path="/login" element={
            session ? <Navigate to="/dashboard" replace /> : <Login />
          } />

          <Route element={<ProtectedRoute session={session} />}>
            <Route path="/" element={<Layout />}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="ledger" element={<Ledger />} />
              <Route path="intelligence" element={<AiInsights />} />
              <Route path="profile" element={<Profile />} />
            </Route>
          </Route>
        </Routes>
      </EmailSyncProvider>
    </BrowserRouter>
  );
}

function syncSessionToLocalStorage(session) {
  localStorage.setItem('ee_token', session.access_token);

  const user = session.user;
  localStorage.setItem('ee_user', JSON.stringify({
    id: user.id,
    email: user.email,
    name: user.user_metadata?.full_name || user.user_metadata?.name || '',
    full_name: user.user_metadata?.full_name || user.user_metadata?.name || '',
    avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture || '',
  }));

  if (session.provider_token) {
    localStorage.setItem('ee_provider_token', session.provider_token);
  }
  if (session.provider_refresh_token) {
    localStorage.setItem('ee_provider_refresh_token', session.provider_refresh_token);
  }
}
