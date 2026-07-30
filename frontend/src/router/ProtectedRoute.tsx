import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router';
import { useAuthStore } from '@/store/auth.store';
import { authApi } from '@/services/auth.service';
import { api } from '@/services/api';
import { connectSocket } from '@/services/socket';

/**
 * При перезагрузке страницы access-токен в памяти теряется — пробуем восстановить
 * сессию через refresh-cookie (httpOnly), прежде чем решать, пускать ли пользователя.
 */
export function ProtectedRoute() {
  const { isAuthenticated, setSession, accessToken } = useAuthStore();
  const [isChecking, setIsChecking] = useState(!isAuthenticated);

  useEffect(() => {
    if (isAuthenticated) {
      return;
    }

    api
      .post<{ user: unknown; accessToken: string }>('/auth/refresh')
      .then(async ({ data }) => {
        useAuthStore.setState({ accessToken: data.accessToken });
        const { data: profile } = await authApi.me();
        setSession(profile, data.accessToken);
        connectSocket(data.accessToken);
      })
      .catch(() => undefined)
      .finally(() => setIsChecking(false));
  }, [isAuthenticated, setSession]);

  if (isChecking) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Загрузка...</div>;
  }

  if (!isAuthenticated || !accessToken) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
