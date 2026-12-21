import {
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  LoaderCircle,
  Search,
  X,
} from "lucide-react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api, get, type Paged } from "./api";
import type { Organization, User } from "./types";

export const cn = (...items: (string | undefined | false | null)[]) =>
  items.filter(Boolean).join(" ");
export function initials(name = "?") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}
const colors = [
  "#e8e3ff",
  "#dceefa",
  "#fce4d7",
  "#d8f2e9",
  "#f5dfea",
  "#e5e9f1",
];
export function Avatar({
  user,
  name,
  size = 32,
  index = 0,
}: {
  user?: User;
  name?: string;
  size?: number;
  index?: number;
}) {
  const text = user?.name || name || "?";
  const i = index || text.charCodeAt(0) % colors.length;
  return (
    <span
      className="avatar"
      title={text}
      style={{
        width: size,
        height: size,
        background: colors[i],
        fontSize: size < 30 ? 10 : size > 40 ? 15 : 11,
      }}
    >
      {initials(text)}
    </span>
  );
}
export function Button({
  children,
  variant = "primary",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
}) {
  return (
    <button className={cn("button", "button-" + variant, className)} {...props}>
      {children}
    </button>
  );
}
export function IconButton({
  children,
  label,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      className={cn("icon-button", className)}
      aria-label={label}
      title={label}
      {...props}
    >
      {children}
    </button>
  );
}
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  const generatedId = useId();
  const controlId = isValidElement(children)
    ? (children.props as { id?: string }).id || generatedId
    : generatedId;
  const control = isValidElement(children)
    ? cloneElement(
        children as React.ReactElement<{ id?: string; "aria-label"?: string }>,
        {
          id: controlId,
          "aria-label":
            (children.props as { "aria-label"?: string })["aria-label"] ||
            label,
        },
      )
    : children;
  return (
    <label className="field" htmlFor={controlId}>
      <span>{label}</span>
      {control}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function Modal({
  title,
  description,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key === "Tab" && ref.current) {
        const items = ref.current.querySelectorAll<HTMLElement>(
          "button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]",
        );
        if (!items.length) return;
        const first = items[0],
          last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    const timer = setTimeout(() => {
      const input = ref.current?.querySelector<HTMLElement>(
        "input:not([disabled]), select:not([disabled]), textarea:not([disabled])",
      );
      const button = ref.current?.querySelector<HTMLElement>(
        "button:not([disabled])",
      );
      (input || button)?.focus();
    }, 0);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", key);
      document.body.style.overflow = "";
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn("modal", wide && "modal-wide")}
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-heading">
          <div>
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <IconButton label="Close dialog" onClick={onClose}>
            <X size={20} />
          </IconButton>
        </div>
        {children}
      </div>
    </div>
  );
}
export function Status({ value }: { value: string }) {
  const names: Record<string, string> = {
    active: "Active",
    on_hold: "On hold",
    completed: "Completed",
    archived: "Archived",
    todo: "To do",
    in_progress: "In progress",
    in_review: "In review",
    done: "Done",
    blocked: "Blocked",
    pending: "Pending",
    approved: "Approved",
    rejected: "Rejected",
  };
  return (
    <span className={"status status-" + value}>
      <i />
      {names[value] || value}
    </span>
  );
}
export function Priority({ value }: { value: string }) {
  return (
    <span className={"priority priority-" + value}>
      <i />
      {value.charAt(0).toUpperCase() + value.slice(1)}
    </span>
  );
}
export function Empty({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <CircleHelp size={25} />
      </div>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}
export function Loading() {
  return (
    <div className="loading">
      <LoaderCircle size={23} className="spin" />
      <span>Loading your workspace…</span>
    </div>
  );
}
export function ErrorBox({ message }: { message: string }) {
  return (
    <div className="error-box" role="alert">
      {message}
    </div>
  );
}
export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="search-input">
      <Search size={17} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button aria-label="Clear search" onClick={() => onChange("")}>
          <X size={15} />
        </button>
      )}
    </div>
  );
}
export function Select({
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="select-wrap">
      <select {...props}>{children}</select>
      <ChevronDown size={15} />
    </div>
  );
}
export function formatDate(
  date?: string,
  options?: Intl.DateTimeFormatOptions,
) {
  if (!date) return "No due date";
  const d = new Date(date.length === 10 ? date + "T12:00:00" : date);
  return Number.isNaN(d.getTime())
    ? "No due date"
    : d.toLocaleDateString(
        "en-US",
        options || { month: "short", day: "numeric" },
      );
}
export function relative(date?: string) {
  if (!date) return "Recently";
  const diff = Math.max(0, (Date.now() - new Date(date).getTime()) / 1000);
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return formatDate(date);
}
export function useResource<T>(
  path: string,
  key: string,
  org?: Organization | null,
  enabled = true,
) {
  return useQuery({
    queryKey: [key, org?.id],
    queryFn: () => get<T>(path),
    enabled: !!org && enabled,
  });
}
export interface PagedResult<T> {
  items: T[];
  meta?: Paged<T>["meta"];
  isLoading: boolean;
  error: Error | null;
  hasMore: boolean;
  loadingMore: boolean;
  loadMore: () => void;
}
export function usePaged<T>(
  path: string,
  key: string,
  org?: Organization | null,
  enabled = true,
): PagedResult<T> {
  const query = useInfiniteQuery({
    queryKey: [key, org?.id],
    queryFn: ({ pageParam }) =>
      api<Paged<T>>(
        path + (path.includes("?") ? "&" : "?") + "page=" + pageParam,
      ),
    initialPageParam: 1,
    getNextPageParam: (last: Paged<T>) =>
      last.meta.current_page < last.meta.last_page
        ? last.meta.current_page + 1
        : undefined,
    enabled: !!org && enabled,
  });
  const items = useMemo(
    () => (query.data?.pages ?? []).flatMap((p) => p.data),
    [query.data],
  );
  const meta = query.data?.pages[query.data.pages.length - 1]?.meta;
  return {
    items,
    meta,
    isLoading: query.isLoading,
    error: (query.error as Error | null) ?? null,
    hasMore: !!query.hasNextPage,
    loadingMore: query.isFetchingNextPage,
    loadMore: () => void query.fetchNextPage(),
  };
}
export function useMutationError(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}
const ToastContext = createContext<(message: string) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = (text: string) => {
    if (timer.current) clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(""), 3500);
  };
  return (
    <ToastContext.Provider value={notify}>
      {children}
      {message && (
        <div className="toast" role="status">
          <CheckCircle2 size={21} />
          <span>{message}</span>
          <button
            aria-label="Dismiss notification"
            onClick={() => setMessage("")}
          >
            <X size={17} />
          </button>
        </div>
      )}
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);
export function CheckMark({ checked }: { checked: boolean }) {
  return (
    <span className={cn("check-mark", checked && "checked")}>
      {checked && <Check size={13} />}
    </span>
  );
}
