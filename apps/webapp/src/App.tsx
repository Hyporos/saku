import { Bar, PageSkeleton } from "./components/Skeleton";
import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes, Navigate, useLocation } from "react-router";
import { AuthProvider } from "./context/AuthContext";
import { NotificationProvider } from "./context/NotificationContext";
import Notifications from "./components/Notifications";
import { useAuth } from "./context/auth";
import Footer from "./components/Footer";
import Header, { AdminPhoneBar } from "./components/Header";
import BeesOnly from "./pages/BeesOnly";
import { CrashBoundary, NotFound } from "./components/StatusCard";

// Each page is its own chunk: the admin never downloads the dashboard's chart library
const Dashboard = lazy(() => import("./pages/Dashboard"));
const AdminPanel = lazy(() => import("./pages/AdminPanel"));
const Login = lazy(() => import("./pages/Login"));

// Fallbacks take the box of the page that replaces them, so nothing jumps when it arrives
const PAGE_FALLBACK = <div className="flex flex-1 min-h-0" />;
const LOGIN_FALLBACK = <div className="bg-background h-dvh" />;

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Shared chrome (Header + Footer) wrapping each protected page
const AppLayout = ({ children, noFooter = false }: { children: React.ReactNode; noFooter?: boolean }) => (
  <div className="flex flex-col h-dvh">
    <Header />
    <div className="flex flex-1 min-h-0">{children}</div>
    {!noFooter && <Footer />}
  </div>
);

// Redirect to /login if unauthenticated; send a member who is not a bee to /bees-only when the
// page needs a bee, so an admin URL says why instead of quietly landing somewhere else.
const ProtectedRoute = ({
  children,
  requireBee = false,
}: {
  children: React.ReactNode;
  requireBee?: boolean;
}) => {
  const { user, isLoading } = useAuth();
  const isAdmin = useLocation().pathname.startsWith("/admin");

  // While the session check answers: the header (an admin screen's one bar on a phone), and the page as
  // grey bars in its own box
  if (isLoading) {
    return (
      <div className="flex flex-col h-dvh">
        <Header />
        {isAdmin && <AdminPhoneBar label={<Bar className="h-2.5 w-24" />} />}
        <div role="status" aria-label="Loading" className="flex flex-1 min-h-0 p-4 md:p-8">
          <PageSkeleton />
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (requireBee && !user.isBee) return <Navigate to="/bees-only" replace />;

  return <>{children}</>;
};

// "/" is where login lands: bees (and the owner) go to the admin, every other member to their dashboard
const RootRedirect = () => {
  const { user } = useAuth();
  return <Navigate to={user?.isBee ? "/admin" : "/dashboard"} replace />;
};

// All /admin/* routes render the same component — extract once to avoid repeating
// the entire ProtectedRoute + AppLayout wrapper tree six times.
const AdminRoute = () => (
  <ProtectedRoute requireBee>
    <AppLayout noFooter>
      <Suspense fallback={PAGE_FALLBACK}>
        <AdminPanel />
      </Suspense>
    </AppLayout>
  </ProtectedRoute>
);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

function App() {
  return (
    <NotificationProvider>
      <Notifications />
      <AuthProvider>
        <BrowserRouter>
        <CrashBoundary>
        <Routes>
          <Route
            path="/login"
            element={
              <Suspense fallback={LOGIN_FALLBACK}>
                <Login />
              </Suspense>
            }
          />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <RootRedirect />
              </ProtectedRoute>
            }
          />

          <Route
            path="/bees-only"
            element={
              <ProtectedRoute>
                <BeesOnly />
              </ProtectedRoute>
            }
          />

          {/* Every signed-in member's own characters and scores; bees open it from the header */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <Suspense fallback={PAGE_FALLBACK}>
                    <Dashboard />
                  </Suspense>
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route path="/admin"                    element={<AdminRoute />} />
          <Route path="/admin/users"              element={<AdminRoute />} />
          <Route path="/admin/users/:userId"      element={<AdminRoute />} />
          <Route path="/admin/characters"         element={<AdminRoute />} />
          <Route path="/admin/characters/:charName" element={<AdminRoute />} />
          <Route path="/admin/scores"             element={<AdminRoute />} />
          <Route path="/admin/exceptions"         element={<AdminRoute />} />
          <Route path="/admin/action-log"         element={<AdminRoute />} />
          <Route path="/admin/scanner"            element={<AdminRoute />} />
          <Route path="/admin/scheduled-tasks"   element={<AdminRoute />} />

          {/* An address the panel does not have */}
          <Route path="*" element={<NotFound />} />
        </Routes>
        </CrashBoundary>
        </BrowserRouter>
      </AuthProvider>
    </NotificationProvider>
  );
}

export default App;