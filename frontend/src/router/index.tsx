import { createBrowserRouter } from 'react-router';
import { AppLayout } from '@/layouts/AppLayout';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { NodesPage } from '@/pages/NodesPage';
import { NodeDetailPage } from '@/pages/NodeDetailPage';
import { ConfiguratorPage } from '@/pages/ConfiguratorPage';
import { AlertsPage } from '@/pages/AlertsPage';
import { UsersPage } from '@/pages/UsersPage';
import { MapPage } from '@/pages/MapPage';
import { ProtectedRoute } from './ProtectedRoute';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <DashboardPage /> },
          { path: '/nodes', element: <NodesPage /> },
          { path: '/nodes/new', element: <ConfiguratorPage /> },
          { path: '/nodes/:id', element: <NodeDetailPage /> },
          { path: '/alerts', element: <AlertsPage /> },
          { path: '/map', element: <MapPage /> },
          { path: '/users', element: <UsersPage /> },
        ],
      },
    ],
  },
]);
