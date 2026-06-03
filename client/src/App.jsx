import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from './lib/supabase';
import { EmailSyncProvider } from './contexts/EmailSyncContext';
import { ToastProvider } from './contexts/ToastContext';
import { SubscriptionProvider, useSubscription } from './contexts/SubscriptionContext';
import PlanRequiredModal from './components/PlanRequiredModal.jsx';
import Layout from './components/Layout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Ledger from './pages/Ledger.jsx';
import AiReport from './pages/AiReport.jsx';
import Profile from './pages/Profile.jsx';
import Admin from './pages/Admin.jsx';
import Landing from './pages/Landing.jsx';
import PrivacyPolicy from './pages/PrivacyPolicy.jsx';
import TermsOfService from './pages/TermsOfService.jsx';
import OAuthAuthorize from './pages/OAuthAuthorize.jsx';
import McpSetup from './pages/McpSetup.jsx';
import InitialSyncModal from './components/InitialSyncModal.jsx';

function ProtectedRoute({ session }) {
  if (!session) {
    return <Navigate to="/landing" replace />;
  }
  return (
    <SubscriptionProvider>
      <PlanGate />
    </SubscriptionProvider>
  );
}

function PlanGate() {
  const { isLocked, loading } = useSubscription();

  if (loading) return null;
  if (isLocked) return <PlanRequiredModal />;
  return <Outlet />;
}

function LoadingScreen() {
  return (
    <div className="h-screen flex items-center justify-center bg-background-light">
      <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}

export default function App() {
  const [session, setSession] = useState(undefined); // undefined = still loading
  const [isFirstLogin, setIsFirstLogin] = useState(false);

  const dismissInitialSync = useCallback(() => {
    setIsFirstLogin(false);
  }, []);

  useEffect(() => {
    // Single source of truth: onAuthStateChange handles ALL session transitions.
    // Supabase fires INITIAL_SESSION synchronously on subscribe, then SIGNED_IN
    // if there's an OAuth hash to process.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        console.log('[Auth]', event, newSession ? 'session✓' : 'null');

        if (event === 'SIGNED_OUT') {
          localStorage.removeItem('ee_token');
          localStorage.removeItem('ee_user');
          localStorage.removeItem('ee_provider_token');
          localStorage.removeItem('ee_provider_refresh_token');
          sessionStorage.removeItem('ee_initial_sync_shown');
          setSession(null);
          return;
        }

        if (newSession) {
          syncSessionToLocalStorage(newSession);
          setSession(newSession);
        } else {
          // null session — but if there's an OAuth hash being processed,
          // don't set null yet. SIGNED_IN will fire soon with the real session.
          const hasOAuthHash = window.location.hash.includes('access_token')
            || window.location.hash.includes('refresh_token');
          if (!hasOAuthHash) {
            setSession(null);
          }
          // If hasOAuthHash, keep session as undefined → LoadingScreen stays up
        }

        // Detect genuine first login (OAuth redirect), not page reload.
        const isOAuthAuthorize = window.location.pathname === '/oauth/authorize';
        if (event === 'SIGNED_IN' && newSession && !isOAuthAuthorize && !sessionStorage.getItem('ee_initial_sync_shown')) {
          sessionStorage.setItem('ee_initial_sync_shown', '1');
          setIsFirstLogin(true);
        }
      }
    );

    // Safety net: if session is still undefined after 4 seconds, assume no session.
    const fallback = setTimeout(() => {
      setSession(prev => prev === undefined ? null : prev);
    }, 4000);

    return () => {
      subscription.unsubscribe();
      clearTimeout(fallback);
    };
  }, []);

  if (session === undefined) {
    return <LoadingScreen />;
  }

  return (
    <ToastProvider>
    <BrowserRouter>
      <ScrollToTop />
      <EmailSyncProvider>
        {isFirstLogin && <InitialSyncModal onDismiss={dismissInitialSync} />}
        <Routes>
          {/* Public pages */}
          <Route path="/landing" element={
            session ? <Navigate to="/dashboard" replace /> : <Landing />
          } />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms-of-service" element={<TermsOfService />} />
          <Route path="/oauth/authorize" element={<OAuthAuthorize session={session} />} />
          <Route path="/mcp-setup" element={<McpSetup />} />

          {/* Protected app */}
          <Route element={<ProtectedRoute session={session} />}>
            <Route path="/" element={<Layout />}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="ledger" element={<Ledger />} />
              <Route path="intelligence" element={<AiReport />} />
              <Route path="profile" element={<Profile />} />
              <Route path="admin" element={<Admin />} />
            </Route>
          </Route>

          {/* Catch-all: unauthenticated → landing, authenticated → dashboard */}
          <Route path="*" element={
            session ? <Navigate to="/dashboard" replace /> : <Navigate to="/landing" replace />
          } />
        </Routes>
      </EmailSyncProvider>
    </BrowserRouter>
    </ToastProvider>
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
