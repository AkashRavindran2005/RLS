import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  LayoutDashboard,
  Building2,
  Server,
  Radar,
  Bug,
  FileSearch,
  BarChart3,
  ScrollText,
  Shield,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';

const ALL_NAV_ITEMS = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['super_admin', 'org_admin', 'analyst', 'viewer'] },
  { path: '/organizations', label: 'Organizations', icon: Building2, roles: ['super_admin'] },
  { path: '/assets', label: 'Assets', icon: Server, roles: ['super_admin', 'org_admin', 'analyst', 'viewer'] },
  { path: '/scans', label: 'Scans', icon: Radar, roles: ['super_admin', 'org_admin', 'analyst'] },
  { path: '/vulnerabilities', label: 'Vulnerabilities', icon: Bug, roles: ['super_admin', 'org_admin', 'analyst'] },
  { path: '/findings', label: 'Findings', icon: FileSearch, roles: ['super_admin', 'org_admin', 'analyst'] },
  { path: '/reports', label: 'Reports', icon: BarChart3, roles: ['super_admin', 'org_admin', 'analyst', 'viewer'] },
  { path: '/audit-logs', label: 'Audit Logs', icon: ScrollText, roles: ['super_admin', 'org_admin', 'viewer'] },
];

export default function Sidebar({ isOpen, onToggle, isMobile }) {
  const { user, role } = useAuth();
  const location = useLocation();

  const navItems = ALL_NAV_ITEMS.filter((item) => item.roles.includes(role || 'viewer'));

  const initials = user?.full_name
    ? user.full_name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'U';

  return (
    <>
      {/* Mobile overlay */}
      {isMobile && isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={onToggle}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 z-50 h-full flex flex-col transition-all duration-300 ease-in-out
          ${isMobile ? (isOpen ? 'translate-x-0' : '-translate-x-full') : ''}
          ${isOpen ? 'w-64' : 'w-20'}
          glass border-r border-white/5
        `}
      >
        {/* Brand */}
        <div className="flex items-center justify-between px-4 h-16 border-b border-white/5 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex-shrink-0 w-9 h-9 rounded-xl gradient-bg flex items-center justify-center shadow-lg shadow-violet-500/20">
              <Shield className="w-5 h-5 text-white" />
            </div>
            {isOpen && (
              <div className="overflow-hidden">
                <h1 className="text-base font-bold gradient-text whitespace-nowrap">
                  SecureTenant
                </h1>
                <p className="text-[10px] text-slate-500 font-medium -mt-0.5">VMS Platform</p>
              </div>
            )}
          </div>
          {isMobile && isOpen && (
            <button
              onClick={onToggle}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-all lg:hidden"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => isMobile && onToggle()}
                className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 relative
                  ${
                    isActive
                      ? 'bg-gradient-to-r from-violet-500/20 to-blue-500/10 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                title={!isOpen ? item.label : undefined}
              >
                {isActive && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-6 rounded-full bg-gradient-to-b from-violet-400 to-blue-400" />
                )}
                <Icon
                  className={`flex-shrink-0 w-5 h-5 transition-colors duration-200 ${
                    isActive ? 'text-violet-400' : 'text-slate-500 group-hover:text-slate-300'
                  }`}
                />
                {isOpen && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* Collapse toggle (desktop) */}
        {!isMobile && (
          <div className="px-3 py-2 border-t border-white/5">
            <button
              onClick={onToggle}
              className="w-full flex items-center justify-center gap-2 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-all duration-200 text-xs"
            >
              {isOpen ? (
                <>
                  <ChevronLeft className="w-4 h-4" />
                  <span>Collapse</span>
                </>
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
          </div>
        )}

        {/* User section */}
        <div className="p-3 border-t border-white/5 flex-shrink-0">
          <div className={`flex items-center gap-3 p-2 rounded-xl bg-white/[0.03] ${isOpen ? '' : 'justify-center'}`}>
            <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center text-xs font-bold text-white">
              {initials}
            </div>
            {isOpen && (
              <div className="min-w-0">
                <p className="text-sm font-medium text-white truncate">
                  {user?.full_name || 'User'}
                </p>
                <p className="text-[10px] text-slate-500 truncate capitalize">
                  {role?.replace('_', ' ') || 'User'}
                </p>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
