import { NavLink, Outlet, useNavigate } from 'react-router';
import { AlertTriangle, LayoutDashboard, MapPin, Server, Users, LogOut, Radio } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusDot } from '@/components/ui/status-dot';
import { useAuthStore } from '@/store/auth.store';
import { authApi } from '@/services/auth.service';
import { disconnectSocket } from '@/services/socket';

const NAV_ITEMS = [
  { to: '/', label: 'Дашборд', icon: LayoutDashboard, end: true },
  { to: '/nodes', label: 'Узлы', icon: Server },
  { to: '/alerts', label: 'Аварии', icon: AlertTriangle },
  { to: '/map', label: 'Карта объектов', icon: MapPin },
  { to: '/users', label: 'Пользователи', icon: Users },
];

export function AppLayout() {
  const navigate = useNavigate();
  const { user, clearSession } = useAuthStore();

  const handleLogout = async () => {
    await authApi.logout().catch(() => undefined);
    disconnectSocket();
    clearSession();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="flex w-60 shrink-0 flex-col border-r border-border bg-card">
        <div className="flex items-center gap-2 border-b border-border px-5 py-5">
          <Radio className="h-5 w-5 text-primary" />
          <div>
            <div className="font-mono text-sm font-semibold tracking-widest text-foreground">SKMONITORING</div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Control Center
            </div>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-3 py-4">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 border-l-2 px-3 py-2 font-mono text-xs uppercase tracking-wider transition-colors ${
                  isActive
                    ? 'border-l-primary bg-primary/10 text-primary'
                    : 'border-l-transparent text-muted-foreground hover:border-l-border hover:bg-accent hover:text-foreground'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-border p-3">
          <div className="mb-2 flex items-center gap-2 px-2 font-mono text-[11px] text-muted-foreground">
            <StatusDot status="ONLINE" />
            <span className="truncate">{user?.email}</span>
          </div>
          <Button variant="ghost" size="sm" className="w-full justify-start gap-2 font-mono text-xs uppercase tracking-wider" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
            Выйти
          </Button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto bg-blueprint">
        <Outlet />
      </main>
    </div>
  );
}
