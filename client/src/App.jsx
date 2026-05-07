import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Navbar from "./components/Navbar";
import SearchPage from "./pages/SearchPage";
import HospitalDetail from "./pages/HospitalDetail";
import LoginPage from "./pages/LoginPage";
import AdminLayout from "./layouts/AdminLayout";
import UserManagement from "./pages/UserManagement";
import DashboardPage from "./pages/DashboardPage";

function ProtectedRoute({ children }) {
  const { token } = useAuth();
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

function AdminRoute({ children }) {
  const { token, user } = useAuth();
  if (!token) return <Navigate to="/login" replace />;
  if (user?.role !== "admin") return <Navigate to="/" replace />;
  return children;
}

function AppRoutes() {
  const { token, user } = useAuth();

  return (
    <div className="app">
      <Routes>
        {/* login */}
        <Route
          path="/login"
          element={
            token ? (
              <Navigate to={user?.role === "admin" ? "/admin" : "/dashboard"} replace />
            ) : (
              <LoginPage />
            )
          }
        />

        {/* admin routes */}
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route index element={<UserManagement />} />
        </Route>

        {/* redirect root to dashboard */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

        {/* standard user routes */}
        <Route
          path="/search"
          element={
            <ProtectedRoute>
              <>
                <Navbar />
                <main className="main-content">
                  <SearchPage />
                </main>
              </>
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <>
                <Navbar />
                <main className="main-content">
                  <DashboardPage />
                </main>
              </>
            </ProtectedRoute>
          }
        />
        <Route path="/profile" element={<Navigate to="/dashboard" replace />} />
        <Route
          path="/hospital/:id"
          element={
            <ProtectedRoute>
              <>
                <Navbar />
                <main className="main-content">
                  <HospitalDetail />
                </main>
              </>
            </ProtectedRoute>
          }
        />
      </Routes>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

export default App;
