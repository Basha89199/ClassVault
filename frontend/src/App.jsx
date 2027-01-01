import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";

import AppLayout from "./components/AppLayout.jsx";
import { PageLoading } from "./components/Feedback.jsx";
import { AuthProvider, useAuth } from "./services/auth.jsx";
import AllSubjectsPage from "./pages/AllSubjectsPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import EditVideoPage from "./pages/EditVideoPage.jsx";
import ForgotPasswordPage from "./pages/ForgotPasswordPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import LibraryPage from "./pages/LibraryPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import ResetPasswordPage from "./pages/ResetPasswordPage.jsx";
import SubjectPage from "./pages/SubjectPage.jsx";
import SubmitVideoPage from "./pages/SubmitVideoPage.jsx";
import VideoPlayerPage from "./pages/VideoPlayerPage.jsx";

function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoading label="Checking your session…" />;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

function GuestOnly() {
  const { user, loading } = useAuth();

  if (loading) {
    return <PageLoading label="Checking your session…" />;
  }

  return user ? <Navigate to="/dashboard" replace /> : <Outlet />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route element={<GuestOnly />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
          </Route>
          <Route element={<RequireAuth />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/library" element={<LibraryPage />} />
              <Route path="/subjects" element={<AllSubjectsPage />} />
              <Route path="/subjects/:subjectId" element={<SubjectPage />} />
              <Route path="/submit" element={<SubmitVideoPage />} />
              <Route path="/videos/:videoId" element={<VideoPlayerPage />} />
              <Route path="/videos/:videoId/edit" element={<EditVideoPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
