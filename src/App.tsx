import React from 'react';
import { HashRouter, MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';
import { DatabaseProvider, useDatabase } from './store/databaseStore';
import { AppShell } from './components/Layout/AppShell';
import { PermissionGuard } from './components/Auth/PermissionGuard';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ClientsPage } from './pages/ClientsPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { RolesPage } from './pages/RolesPage';
import { ServiceOrdersPage } from './pages/ServiceOrdersPage';
import { DriverPage } from './pages/DriverPage';
import { PermissionsPage } from './pages/PermissionsPage';

const HomeRedirect: React.FC = () => {
  const { session, firstAllowedPath } = useDatabase();
  if (!session) return <Navigate to="/login" replace />;
  return <Navigate to={firstAllowedPath} replace />;
};

const AppRoutes: React.FC = () => {
  const { session, firstAllowedPath } = useDatabase();

  return (
    <Routes>
      <Route
        path="/login"
        element={session ? <Navigate to={firstAllowedPath} replace /> : <LoginPage />}
      />

      <Route element={<AppShell />}>
        <Route
          path="/dashboard"
          element={
            <PermissionGuard screen="DASHBOARD">
              <DashboardPage />
            </PermissionGuard>
          }
        />
        <Route
          path="/ordens-servico"
          element={
            <PermissionGuard screen="ORDENS_SERVICO">
              <ServiceOrdersPage />
            </PermissionGuard>
          }
        />
        <Route
          path="/motorista"
          element={
            <PermissionGuard screen="MOTORISTA">
              <DriverPage />
            </PermissionGuard>
          }
        />
        <Route
          path="/clientes"
          element={
            <PermissionGuard screen="CLIENTES">
              <ClientsPage />
            </PermissionGuard>
          }
        />
        <Route
          path="/funcionarios"
          element={
            <PermissionGuard screen="FUNCIONARIOS">
              <EmployeesPage />
            </PermissionGuard>
          }
        />
        <Route
          path="/cargos"
          element={
            <PermissionGuard screen="CARGOS">
              <RolesPage />
            </PermissionGuard>
          }
        />
        <Route
          path="/permissoes"
          element={
            <PermissionGuard screen="PERMISSOES">
              <PermissionsPage />
            </PermissionGuard>
          }
        />
        <Route
          path="/acesso-restrito"
          element={
            <div className="eco-card p-10 text-center">
              <h2 className="text-lg font-bold text-ink">Nenhuma tela liberada para este cargo</h2>
              <p className="mt-2 text-sm text-ink-3">
                Solicite ao Administrador a liberação de módulos na matriz de Permissões dos Cargos.
              </p>
            </div>
          }
        />
      </Route>

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
};

// HashRouter funciona em qualquer hospedagem estática sem configuração de servidor.
// MemoryRouter é usado no build embutido (VITE_ROUTER=memory), onde a URL da página não muda.
const Router = import.meta.env.VITE_ROUTER === 'memory' ? MemoryRouter : HashRouter;

export function App() {
  return (
    <DatabaseProvider>
      <Router>
        <AppRoutes />
      </Router>
    </DatabaseProvider>
  );
}

export default App;
