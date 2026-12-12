import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingScreen from './LoadingScreen';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // Wait for Supabase to resolve the session before making any decision.
  // Without this check, the component renders with user=null before the
  // async getSession() call finishes, causing an immediate bounce to /auth.
  if (loading) {
    return <LoadingScreen />;
  }

  if (!user) {
    const staffMode = localStorage.getItem('outpost_staff_mode') === 'true';
    return <Navigate to={staffMode ? '/staff-login' : '/auth'} state={{ from: location }} replace />;
  }

  return children;
}
