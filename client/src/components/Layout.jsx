import { useState, useMemo, useEffect } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, ReceiptText, Sparkles, Settings, Menu, X, MessageSquare, Lock, Shield } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import KharchLogo from './KharchLogo';
import AssistantSidebar from './AssistantSidebar.jsx';
import LockedAssistantSidebar from './LockedAssistantSidebar.jsx';
import TrialBanner from './TrialBanner.jsx';
import { useSubscription } from '../contexts/SubscriptionContext';
import clsx from 'clsx';

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const isProfile = location.pathname === '/profile' || location.pathname === '/admin';
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const { isPro } = useSubscription();
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    fetchWithAuth('/admin/check')
      .then((data) => setIsAdmin(data?.is_admin === true))
      .catch(() => setIsAdmin(false));
  }, []);

  const cachedUser = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('ee_user') || '{}'); } catch { return {}; }
  }, []);
  const avatarUrl = cachedUser.avatar_url || '';

  const navItems = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/ledger', icon: ReceiptText, label: 'The Ledger' },
    { to: '/intelligence', icon: Sparkles, label: 'AI Report', requiresPro: true },
    { to: '/profile', icon: Settings, label: 'Settings' },
    ...(isAdmin ? [{ to: '/admin', icon: Shield, label: 'Admin' }] : []),
  ];

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-surface text-on-surface">
      {/* Top Navigation */}
      <nav className="h-20 w-full bg-white/40 backdrop-blur-[40px] shadow-[0_40px_100px_-20px_rgba(5,150,105,0.06)] flex items-center justify-between px-4 md:px-8 shrink-0 z-40">
        <div className="flex items-center gap-4 md:gap-12">
          {/* Mobile Menu Toggle */}
          <button
            className="lg:hidden text-emerald-900"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <X /> : <Menu />}
          </button>

          {/* Brand Logo */}
          <div className="flex items-center gap-3">
            <KharchLogo size={32} className="text-emerald-900 shrink-0" />
            <div className="flex flex-col">
              <div className="flex items-baseline gap-0.5">
                <span className="text-emerald-900 text-sm md:text-base font-display italic font-semibold tracking-tight leading-tight">Kharch</span>
                <span className="text-emerald-600 text-sm md:text-base font-display italic font-semibold tracking-tight leading-tight">AI</span>
              </div>
              <p className="text-text-muted text-[7px] md:text-[8px] uppercase tracking-[0.2em] font-medium">Know where it went</p>
            </div>
            
          </div>

          {/* Desktop Nav Links */}
          <div className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => {
              const locked = item.requiresPro && !isPro;
              return locked ? (
                <span
                  key={item.to}
                  className="flex items-center gap-2 px-4 py-2 text-[0.875rem] tracking-tight text-slate-400 cursor-not-allowed opacity-50 border-b-2 border-transparent"
                  title="Upgrade to Pro to access this feature"
                >
                  <item.icon className="w-[18px] h-[18px]" />
                  <span>{item.label}</span>
                  <Lock className="w-3 h-3" />
                </span>
              ) : (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => clsx(
                    "flex items-center gap-2 px-4 py-2 transition-colors group text-[0.875rem] tracking-tight",
                    isActive
                      ? "text-emerald-700 font-semibold border-b-2 border-emerald-600/50"
                      : "text-slate-500 hover:text-emerald-700 border-b-2 border-transparent"
                  )}
                >
                  <item.icon className="w-[18px] h-[18px]" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:block text-[0.6875rem] text-text-muted font-mono uppercase tracking-wider">
            System Status: <span className="text-emerald-600 font-bold">Online</span>
          </div>
          {/* User avatar */}
          {avatarUrl && (
            <img
              src={avatarUrl}
              alt="Avatar"
              referrerPolicy="no-referrer"
              className="size-7 md:size-8 rounded-full border border-outline-variant object-cover"
            />
          )}
          {/* Mobile Assistant Toggle */}
          {!isProfile && (
            <button
              className="lg:hidden text-emerald-900 p-2"
              onClick={() => setIsAssistantOpen(!isAssistantOpen)}
            >
              <MessageSquare className="w-6 h-6" />
            </button>
          )}
        </div>
      </nav>

      {/* Mobile Nav Menu */}
      {isMobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-20 bg-white/80 backdrop-blur-[30px] z-50 p-4 flex flex-col gap-2">
          {navItems.map((item) => {
            const locked = item.requiresPro && !isPro;
            return locked ? (
              <span
                key={item.to}
                className="flex items-center gap-4 p-4 text-slate-400 opacity-50 border-b border-outline-variant/30"
              >
                <item.icon className="w-6 h-6" />
                <span className="text-[0.875rem] tracking-tight">{item.label}</span>
                <Lock className="w-3.5 h-3.5 ml-auto" />
              </span>
            ) : (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setIsMobileMenuOpen(false)}
                className={({ isActive }) => clsx(
                  "flex items-center gap-4 p-4 transition-colors",
                  isActive
                    ? "text-emerald-700 font-semibold border-b border-emerald-600/30"
                    : "text-slate-500 border-b border-outline-variant/30"
                )}
              >
                <item.icon className="w-6 h-6" />
                <span className="text-[0.875rem] tracking-tight">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      )}

      {/* Trial Banner */}
      <TrialBanner />

      {/* Lower Layout Wrapper */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Main Content Area */}
        <main className="flex-1 flex flex-col h-full bg-surface relative overflow-hidden">
          <Outlet />
        </main>

        {/* Persistent AI Chatbot - Desktop */}
        {!isProfile && (
          <div className={clsx(
            "fixed lg:relative inset-0 lg:inset-auto z-50 lg:z-20 lg:flex transition-transform duration-300",
            isAssistantOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0",
            !isAssistantOpen && "hidden lg:flex"
          )}>
            {/* Mobile Overlay */}
            <div
              className="lg:hidden absolute inset-0 bg-black/20 backdrop-blur-sm"
              onClick={() => setIsAssistantOpen(false)}
            />
            <div className="relative ml-auto h-full w-[420px] bg-white/20 backdrop-blur-[30px] refractive-edge-left shadow-[−20px_0_60px_-10px_rgba(5,150,105,0.06)]">
              {isPro ? (
                <AssistantSidebar onClose={() => setIsAssistantOpen(false)} navigate={navigate} />
              ) : (
                <LockedAssistantSidebar />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
