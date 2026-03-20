import { useState, useMemo } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { LayoutDashboard, ReceiptText, BrainCircuit, Settings, Menu, X, MessageSquare, IndianRupee } from 'lucide-react';
import AssistantSidebar from './AssistantSidebar.jsx';
import clsx from 'clsx';

export default function Layout() {
  const location = useLocation();
  const isProfile = location.pathname === '/profile';
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);

  const cachedUser = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('ee_user') || '{}'); } catch { return {}; }
  }, []);
  const avatarUrl = cachedUser.avatar_url || '';

  const navItems = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/ledger', icon: ReceiptText, label: 'The Ledger' },
    { to: '/intelligence', icon: BrainCircuit, label: 'Intelligence' },
    { to: '/profile', icon: Settings, label: 'Settings' },
  ];

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-background-light text-text-main">
      {/* Top Navigation */}
      <nav className="h-[72px] w-full bg-surface border-b-2 border-pure-black flex items-center justify-between px-4 md:px-8 shrink-0 z-40">
        <div className="flex items-center gap-4 md:gap-12">
          {/* Mobile Menu Toggle */}
          <button 
            className="lg:hidden text-pure-black"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <X /> : <Menu />}
          </button>

          {/* Brand Logo */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 md:w-9 md:h-9 bg-pure-black flex items-center justify-center relative overflow-hidden shrink-0">
              <IndianRupee className="w-4 h-4 text-primary" />
              <div className="absolute top-0 right-0 w-1.5 h-1.5 bg-primary" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-baseline gap-0.5">
                <span className="text-pure-black text-sm md:text-base font-display font-semibold tracking-tight leading-tight">Kharch</span>
                <span className="text-primary text-sm md:text-base font-display font-semibold tracking-tight leading-tight">AI</span>
              </div>
              <p className="text-text-muted text-[7px] md:text-[8px] uppercase tracking-[0.2em] font-medium">Know where it went</p>
            </div>
            {/* User avatar */}
            {avatarUrl && (
              <img
                src={avatarUrl}
                alt="Avatar"
                referrerPolicy="no-referrer"
                className="rounded-full size-7 md:size-8 border border-border-color object-cover ml-2"
              />
            )}
          </div>

          {/* Desktop Nav Links */}
          <div className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink 
                key={item.to}
                to={item.to} 
                className={({ isActive }) => clsx(
                  "flex items-center gap-2 px-4 py-2 transition-colors group border",
                  isActive ? "bg-pure-black text-surface border-pure-black" : "text-text-main hover:bg-background-light border-transparent"
                )}
              >
                <item.icon className="w-[18px] h-[18px] group-hover:text-pure-black transition-colors" />
                <span className="text-xs uppercase tracking-wider font-semibold">{item.label}</span>
              </NavLink>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:block text-[10px] text-text-muted font-mono uppercase tracking-tighter">
            System Status: <span className="text-primary font-bold">Online</span>
          </div>
          {/* Mobile Assistant Toggle */}
          {!isProfile && (
            <button 
              className="lg:hidden text-pure-black p-2"
              onClick={() => setIsAssistantOpen(!isAssistantOpen)}
            >
              <MessageSquare className="w-6 h-6" />
            </button>
          )}
        </div>
      </nav>

      {/* Mobile Nav Menu */}
      {isMobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-[72px] bg-surface z-50 p-4 flex flex-col gap-2">
          {navItems.map((item) => (
            <NavLink 
              key={item.to}
              to={item.to} 
              onClick={() => setIsMobileMenuOpen(false)}
              className={({ isActive }) => clsx(
                "flex items-center gap-4 p-4 transition-colors border-b border-border-color",
                isActive ? "bg-primary/10 text-pure-black font-bold" : "text-text-main"
              )}
            >
              <item.icon className="w-6 h-6" />
              <span className="text-sm uppercase tracking-widest">{item.label}</span>
            </NavLink>
          ))}
        </div>
      )}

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
            <div className="relative ml-auto h-full w-[320px] bg-surface shadow-2xl lg:shadow-none">
              <AssistantSidebar onClose={() => setIsAssistantOpen(false)} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
