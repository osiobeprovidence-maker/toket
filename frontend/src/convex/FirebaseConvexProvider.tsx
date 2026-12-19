import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ConvexProviderWithAuth } from "convex/react";
import { onIdTokenChanged } from "firebase/auth";
import { auth } from "../firebase/config";
import { convex } from "./client";

function useFirebaseAuth() {
  const [state, setState] = useState({ loading: true, signedIn: false });
  useEffect(() => onIdTokenChanged(auth, user => {
    setState({ loading: false, signedIn: !!user });
  }), []);
  const fetchAccessToken = useCallback(async ({ forceRefreshToken }: { forceRefreshToken: boolean }) => {
    return await auth.currentUser?.getIdToken(forceRefreshToken) ?? null;
  }, []);
  return { isLoading: state.loading, isAuthenticated: state.signedIn, fetchAccessToken };
}

export function FirebaseConvexProvider({ children }: { children: ReactNode }) {
  return <ConvexProviderWithAuth client={convex} useAuth={useFirebaseAuth}>{children}</ConvexProviderWithAuth>;
}