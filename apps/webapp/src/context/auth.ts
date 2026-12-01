import { createContext, useContext } from "react";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export interface AuthUser {
  id: string;
  username: string;
  avatar: string;
  // Set by the auth server from the guild roles; isBee is also true for the owner
  isBee: boolean;
  isOwner: boolean;
}

export interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  isLoading: true,
});

export const useAuth = () => useContext(AuthContext);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Request errors the session-expiry handler already told the user about, so callers skip their own toast
const expiredErrors = new WeakSet<object>();

export const markSessionExpired = (error: object) => expiredErrors.add(error);

export const isSessionExpired = (error: unknown) =>
  typeof error === "object" && error !== null && expiredErrors.has(error);

// Set when a session ends mid-use, read once by the login page so it can say why it is showing
let signedOutNotice = false;

export const noteSignedOut = () => {
  signedOutNotice = true;
};

export const hasSignedOutNotice = () => signedOutNotice;

export const clearSignedOutNotice = () => {
  signedOutNotice = false;
};
