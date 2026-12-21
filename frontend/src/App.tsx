import { useCallback, useEffect, useState } from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Bell,
  BookOpen,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Command,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { api, ApiError, clearCsrf, get, mutate } from "./api";
import { AppContext, useApp } from "./context";
import {
  Avatar,
  Button,
  Empty,
  Field,
  IconButton,
  Loading,
  Modal,
  SearchInput,
  ToastProvider,
  useToast,
} from "./ui";
import type { Organization, Project, Task, User } from "./types";
import Dashboard from "./pages/Dashboard";
import Projects from "./pages/Projects";
import Tasks from "./pages/Tasks";
import Approvals from "./pages/Approvals";
import Team from "./pages/Team";
import ActivityPage from "./pages/Activity";
import SettingsPage from "./pages/Settings";
import NotificationsPage from "./pages/Notifications";
import InvitePage from "./pages/Invite";

const nav = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/tasks", label: "Tasks", icon: CheckSquare },
  { to: "/approvals", label: "Approvals", icon: ShieldCheck },
  { to: "/team", label: "Team", icon: Users },
  { to: "/activity", label: "Activity", icon: Activity },
];
let bootPromise: Promise<User | null> | undefined;
function boot() {
  if (!bootPromise)
    bootPromise = get<User>("/auth/me").catch(async (e) => {
      if (
        e instanceof ApiError &&
        e.status === 401 &&
        localStorage.getItem("opsflow.loggedOut") !== "1"
      ) {
        try {
          return (await mutate<User>("/auth/demo", "POST")).data;
        } catch {
          return null;
        }
      }
      if (e instanceof ApiError && e.status === 401) return null;
      throw e;
    });
  return bootPromise;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [org, setOrg] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState(false);
  const [help, setHelp] = useState(false);
  const [workspace, setWorkspace] = useState(false);
  const [mobile, setMobile] = useState(false);
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const apply = useCallback((value: User) => {
    setUser(value);
    const stored = localStorage.getItem("opsflow.org");
    const available = value.organizations || [];
    setOrg(
      available.find((o) => String(o.id) === stored) || available[0] || null,
    );
  }, []);
  useEffect(() => {
    boot()
      .then((value) => {
        if (value) apply(value);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [apply]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearch((s) => !s);
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    setMobile(false);
  }, [location.pathname]);
  const refreshUser = async () => {
    const value = await get<User>("/auth/me");
    apply(value);
  };
  const logout = async () => {
    await mutate("/auth/logout", "POST");
    localStorage.setItem("opsflow.loggedOut", "1");
    clearCsrf();
    queryClient.clear();
    setUser(null);
    setOrg(null);
    bootPromise = undefined;
    if (location.pathname !== "/invite") navigate("/");
  };
  const switchOrg = (value: Organization) => {
    setOrg(value);
    localStorage.setItem("opsflow.org", String(value.id));
    queryClient.clear();
    navigate("/");
  };
  const role = org?.role || org?.pivot?.role || "member";
  const organizations = user?.organizations || [];
  const unreadCount = useQuery({
    queryKey: ["unread-count", org?.id],
    queryFn: () =>
      get<{ count: number }>(
        `/organizations/${org!.id}/notifications/unread-count`,
      ),
    enabled: !!org,
  });
  const unread = unreadCount.data?.count || 0;
  const pendingApprovals = useQuery({
    queryKey: ["pending-approvals", org?.id],
    queryFn: () =>
      api<{ data: unknown[]; meta: { total: number } }>(
        `/organizations/${org!.id}/approvals?status=pending&per_page=1`,
      ),
    enabled: !!org,
  });
  const pendingCount = pendingApprovals.data?.meta.total || 0;
  const active =
    nav.find((n) =>
      n.to === "/"
        ? location.pathname === "/"
        : location.pathname.startsWith(n.to),
    )?.label ||
    (location.pathname === "/settings"
      ? "Settings"
      : location.pathname === "/notifications"
        ? "Notifications"
        : "Workspace");
  return (
    <ToastProvider>
      {loading ? (
        <div className="boot">
          <div className="brand-mark">
            <Sparkles size={25} />
          </div>
          <Loading />
        </div>
      ) : error ? (
        <div className="boot">
          <Empty
            title="Could not connect to OpsFlow"
            description={error}
            action={
              <Button onClick={() => window.location.reload()}>
                Try again
              </Button>
            }
          />
        </div>
      ) : !user || !org ? (
        <Login onLogin={apply} />
      ) : (
        <AppContext.Provider
          value={{
            user,
            org,
            role,
            organizations,
            switchOrg,
            refreshUser,
            logout,
            openSearch: () => setSearch(true),
          }}
        >
          <div className="app-shell">
            {mobile && (
              <button
                className="sidebar-scrim"
                aria-label="Close navigation"
                onClick={() => setMobile(false)}
              />
            )}
            <aside className={mobile ? "sidebar sidebar-open" : "sidebar"}>
              <Link to="/" className="brand">
                <span className="brand-mark">
                  <Sparkles size={23} />
                </span>
                <span>
                  Ops<span>Flow</span>
                  <small>OPERATIONS, IN FLOW.</small>
                </span>
              </Link>
              <button
                className="workspace-switch"
                onClick={() => setWorkspace(true)}
              >
                <span className="workspace-avatar">
                  {org.name.slice(0, 1).toUpperCase()}
                </span>
                <span>
                  <strong>{org.name}</strong>
                  <small>{org.plan || "Pro"} workspace</small>
                </span>
                <ChevronDown size={15} />
              </button>
              <div className="nav-label">WORKSPACE</div>
              <nav>
                {nav.map((n) => (
                  <NavLink
                    key={n.to}
                    to={n.to}
                    end={n.to === "/"}
                    className={({ isActive }) =>
                      isActive ? "nav-item active" : "nav-item"
                    }
                  >
                    <n.icon size={19} />
                    <span>{n.label}</span>
                    {n.to === "/approvals" && pendingCount > 0 && (
                      <span className="nav-count">{pendingCount}</span>
                    )}
                  </NavLink>
                ))}
              </nav>
              <div className="sidebar-bottom">
                <div className="nav-label">SUPPORT</div>
                <NavLink
                  to="/settings"
                  className={({ isActive }) =>
                    isActive ? "nav-item active" : "nav-item"
                  }
                >
                  <Settings size={19} />
                  <span>Settings</span>
                </NavLink>
                <button className="nav-item" onClick={() => setHelp(true)}>
                  <CircleHelp size={19} />
                  <span>Help & getting started</span>
                  <ChevronRight size={15} />
                </button>
                <div className="sidebar-note">
                  <span className="sidebar-note-icon">
                    <Sparkles size={17} />
                  </span>
                  <div>
                    <strong>Make work flow.</strong>
                    <small>Everything your team needs, together.</small>
                  </div>
                </div>
                <button className="sidebar-user" onClick={() => setHelp(true)}>
                  <Avatar user={user} size={34} />
                  <span>
                    <strong>{user.name}</strong>
                    <small>
                      {role.charAt(0).toUpperCase() + role.slice(1)}
                    </small>
                  </span>
                  <ChevronDown size={15} />
                </button>
              </div>
            </aside>
            <div className="main-shell">
              <header className="topbar">
                <div className="breadcrumb">
                  <IconButton
                    label="Open navigation"
                    className="mobile-menu"
                    onClick={() => setMobile(true)}
                  >
                    <Menu size={21} />
                  </IconButton>
                  <span>Workspace</span>
                  <ChevronRight size={15} />
                  <strong>{active}</strong>
                </div>
                <div className="top-actions">
                  <button
                    className="global-search"
                    onClick={() => setSearch(true)}
                  >
                    <Search size={18} />
                    <span>Search anything...</span>
                    <kbd>
                      <Command size={11} /> K
                    </kbd>
                  </button>
                  <Link
                    className="icon-button notification-button"
                    aria-label="Notifications"
                    to="/notifications"
                  >
                    <Bell size={21} />
                    {unread > 0 && <i />}
                  </Link>
                  <span className="top-divider" />
                  <button
                    className="profile-button"
                    aria-label="Account menu"
                    onClick={() => setHelp(true)}
                  >
                    <Avatar user={user} size={34} />
                    <ChevronDown size={14} />
                  </button>
                </div>
              </header>
              <main className="main-content">
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/projects" element={<Projects />} />
                  <Route path="/projects/:id" element={<Projects />} />
                  <Route path="/tasks" element={<Tasks />} />
                  <Route path="/tasks/:id" element={<Tasks />} />
                  <Route path="/approvals" element={<Approvals />} />
                  <Route path="/team" element={<Team />} />
                  <Route path="/activity" element={<ActivityPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route
                    path="/notifications"
                    element={<NotificationsPage />}
                  />
                  <Route path="/invite" element={<InvitePage />} />
                  <Route
                    path="*"
                    element={
                      <Empty
                        title="Page not found"
                        description="This page does not exist."
                        action={
                          <Link to="/" className="button button-primary">
                            Go to overview
                          </Link>
                        }
                      />
                    }
                  />
                </Routes>
              </main>
              <footer className="footer">
                <span>
                  © {new Date().getFullYear()} OpsFlow. Built for better
                  teamwork.
                </span>
                <span>
                  <i /> All systems operational
                </span>
              </footer>
            </div>
            {search && <GlobalSearch onClose={() => setSearch(false)} />}
            {help && (
              <Modal
                title="Your OpsFlow workspace"
                description="A little guidance to help you get the most out of your team."
                onClose={() => setHelp(false)}
              >
                <div className="help-content">
                  <div>
                    <BookOpen size={23} />
                    <span>
                      <strong>Get started</strong>
                      <small>
                        Create a project, add tasks, and invite your team. Use
                        approvals for decisions that need a second set of eyes.
                      </small>
                    </span>
                  </div>
                  <div>
                    <Command size={23} />
                    <span>
                      <strong>Find anything quickly</strong>
                      <small>
                        Press Ctrl or Command + K to search projects and tasks.
                      </small>
                    </span>
                  </div>
                  <div>
                    <ShieldCheck size={23} />
                    <span>
                      <strong>Secure by default</strong>
                      <small>
                        Every workspace is isolated. Owners and admins manage
                        access; members collaborate and viewers stay informed.
                      </small>
                    </span>
                  </div>
                </div>
                <div className="modal-actions">
                  <Button variant="secondary" onClick={logout}>
                    <LogOut size={17} /> Sign out
                  </Button>
                  <Button
                    onClick={() => {
                      setHelp(false);
                      navigate("/settings");
                    }}
                  >
                    Workspace settings
                  </Button>
                </div>
              </Modal>
            )}
            {workspace && (
              <WorkspaceModal
                organizations={organizations}
                current={org}
                onClose={() => setWorkspace(false)}
                onSwitch={switchOrg}
                onCreated={async () => {
                  await refreshUser();
                  setWorkspace(false);
                }}
              />
            )}
          </div>
        </AppContext.Provider>
      )}
    </ToastProvider>
  );
}

function Login({ onLogin }: { onLogin: (user: User) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const response = await mutate<User>("/auth/" + mode, "POST", data);
      localStorage.removeItem("opsflow.loggedOut");
      onLogin(response.data);
      toast(mode === "register" ? "Workspace created!" : "Welcome back!");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  };
  const demo = async () => {
    setBusy(true);
    try {
      const r = await mutate<User>("/auth/demo", "POST");
      localStorage.removeItem("opsflow.loggedOut");
      onLogin(r.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Demo is unavailable.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="login-layout">
      <section className="login-brand">
        <div className="brand">
          <span className="brand-mark">
            <Sparkles size={26} />
          </span>
          <span>
            Ops<span>Flow</span>
            <small>OPERATIONS, IN FLOW.</small>
          </span>
        </div>
        <div>
          <span className="eyebrow">BETTER TOGETHER.</span>
          <h1>
            Great work
            <br />
            starts with <em>flow.</em>
          </h1>
          <p>
            Give your team one place to plan, collaborate, and move important
            work forward.
          </p>
        </div>
        <small>Built for teams that make things happen.</small>
      </section>
      <section className="login-form">
        <div>
          <span className="eyebrow">WELCOME TO OPSFLOW</span>
          <h2>{mode === "login" ? "Welcome back." : "Make work flow."}</h2>
          <p>
            {mode === "login"
              ? "Sign in to your workspace to pick up where you left off."
              : "Create your account and your first workspace."}
          </p>
          <form onSubmit={submit}>
            {mode === "register" && (
              <>
                <Field label="Full name">
                  <input name="name" required placeholder="Alex Morgan" />
                </Field>
                <Field label="Workspace name">
                  <input
                    name="organization"
                    required
                    placeholder="Acme Studio"
                  />
                </Field>
              </>
            )}
            <Field label="Email address">
              <input
                name="email"
                type="email"
                required
                placeholder="you@company.com"
              />
            </Field>
            <Field label="Password">
              <input
                name="password"
                type="password"
                required
                minLength={8}
                placeholder="At least 8 characters"
              />
            </Field>
            {mode === "register" && (
              <Field label="Confirm password">
                <input
                  name="password_confirmation"
                  type="password"
                  required
                  minLength={8}
                />
              </Field>
            )}
            {error && (
              <div className="error-box" role="alert">
                {error}
              </div>
            )}
            <Button type="submit" disabled={busy}>
              {busy
                ? "Please wait…"
                : mode === "login"
                  ? "Sign in"
                  : "Create workspace"}
            </Button>
          </form>
          <div className="login-divider">
            <span>or</span>
          </div>
          <Button variant="secondary" onClick={demo} disabled={busy}>
            <Sparkles size={18} /> Explore the demo workspace
          </Button>
          <p className="login-switch">
            {mode === "login" ? "New to OpsFlow?" : "Already have an account?"}{" "}
            <button
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError("");
              }}
            >
              {mode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </div>
      </section>
    </div>
  );
}

function GlobalSearch({ onClose }: { onClose: () => void }) {
  const { org } = useApp();
  const [term, setTerm] = useState("");
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const trimmed = term.trim();
    if (!trimmed) {
      setProjects([]);
      setTasks([]);
      setError("");
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(() => {
      const q = encodeURIComponent(trimmed);
      Promise.all([
        get<Project[]>(
          `/organizations/${org.id}/projects?search=${q}&per_page=4`,
        ),
        get<Task[]>(`/organizations/${org.id}/tasks?search=${q}&per_page=5`),
      ])
        .then(([p, t]) => {
          setProjects(p);
          setTasks(t);
          setError("");
        })
        .catch((e) => setError(e.message))
        .finally(() => setSearching(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [term, org.id]);
  const matchingP = projects;
  const matchingT = tasks;
  return (
    <Modal title="Search your workspace" onClose={onClose}>
      <SearchInput
        value={term}
        onChange={setTerm}
        placeholder="Search projects and tasks…"
      />
      {error && <p className="error-box">{error}</p>}
      {searching && <p className="muted">Searching…</p>}
      <div className="search-results">
        <h4>PROJECTS</h4>
        {matchingP.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              navigate("/projects/" + p.id);
              onClose();
            }}
          >
            <span className="project-dot" style={{ background: p.color }} />
            <span>{p.name}</span>
            <ChevronRight size={16} />
          </button>
        ))}
        <h4>TASKS</h4>
        {matchingT.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              navigate("/tasks?task=" + t.id);
              onClose();
            }}
          >
            <CheckSquare size={17} />
            <span>{t.title}</span>
            <ChevronRight size={16} />
          </button>
        ))}
        {!matchingP.length && !matchingT.length && (
          <Empty
            title="No matches"
            description="Try a different search term."
          />
        )}
      </div>
    </Modal>
  );
}

function WorkspaceModal({
  organizations,
  current,
  onClose,
  onSwitch,
  onCreated,
}: {
  organizations: Organization[];
  current: Organization;
  onClose: () => void;
  onSwitch: (o: Organization) => void;
  onCreated: () => Promise<void>;
}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const toast = useToast();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const r = await mutate<Organization>("/organizations", "POST", { name });
      localStorage.setItem("opsflow.org", String(r.data.id));
      await onCreated();
      toast("Workspace created!");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create workspace.");
    }
  };
  return (
    <Modal
      title="Your workspaces"
      description="Switch teams or start a new workspace."
      onClose={onClose}
    >
      <div className="workspace-list">
        {organizations.map((o) => (
          <button
            key={o.id}
            onClick={() => {
              onSwitch(o);
              onClose();
            }}
          >
            <span className="workspace-avatar">{o.name[0]}</span>
            <span>
              <strong>{o.name}</strong>
              <small>{o.pivot?.role || o.role || "member"}</small>
            </span>
            {o.id === current.id && (
              <span className="selected-label">Current</span>
            )}
          </button>
        ))}
      </div>
      {creating ? (
        <form className="workspace-create" onSubmit={submit}>
          <Field label="Workspace name">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Your team name"
            />
          </Field>
          {error && <p className="error-box">{error}</p>}
          <Button type="submit">Create workspace</Button>
        </form>
      ) : (
        <Button
          variant="secondary"
          className="full-width"
          onClick={() => setCreating(true)}
        >
          <Plus size={18} /> Create a workspace
        </Button>
      )}
    </Modal>
  );
}
