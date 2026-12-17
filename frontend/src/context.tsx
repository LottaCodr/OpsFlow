import { createContext, useContext } from "react";
import type { Organization, User } from "./types";
export interface AppContextValue {
  user: User;
  org: Organization;
  role: string;
  organizations: Organization[];
  switchOrg: (org: Organization) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  openSearch: () => void;
}
export const AppContext = createContext<AppContextValue | null>(null);
export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("App context not available");
  return value;
}
export const base = (org: Organization) => `/organizations/${org.id}`;
