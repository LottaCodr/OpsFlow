export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;
  constructor(
    message: string,
    status: number,
    errors?: Record<string, string[]>,
  ) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}
let csrfPromise: Promise<void> | undefined;
function cookie(name: string) {
  const match = document.cookie.match(
    new RegExp("(?:^|; )" + name + "=([^;]*)"),
  );
  return match ? decodeURIComponent(match[1]) : "";
}
async function csrf() {
  if (!csrfPromise)
    csrfPromise = fetch("/sanctum/csrf-cookie", { credentials: "same-origin" })
      .then((r) => {
        if (!r.ok)
          throw new ApiError(
            "Could not initialize a secure session.",
            r.status,
          );
      })
      .catch((e) => {
        csrfPromise = undefined;
        throw e;
      });
  return csrfPromise;
}
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const method = options.method || "GET";
  if (method !== "GET") {
    await csrf();
  }
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };
  if (method !== "GET") {
    const token = cookie("XSRF-TOKEN");
    if (token) headers["X-XSRF-TOKEN"] = token;
  }
  const response = await fetch("/api/v1" + path, {
    ...options,
    headers,
    credentials: "same-origin",
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new ApiError(
      data.message || "Something went wrong. Please try again.",
      response.status,
      data.errors,
    );
  return data as T;
}
export const get = <T>(path: string) =>
  api<{ data: T }>(path).then((r) => r.data);
export interface PageMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}
export interface Paged<T> {
  data: T[];
  meta: PageMeta;
}
export const getPaged = <T>(path: string) => api<Paged<T>>(path);
export const mutate = <T>(path: string, method: string, data?: unknown) =>
  api<{ data: T; token?: string }>(path, {
    method,
    body: data === undefined ? undefined : JSON.stringify(data),
  });
export function clearCsrf() {
  csrfPromise = undefined;
}
export async function download(path: string) {
  const response = await fetch("/api/v1" + path, {
    credentials: "same-origin",
  });
  if (!response.ok) throw new Error("Could not export the report.");
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "opsflow-tasks.csv";
  a.click();
  URL.revokeObjectURL(url);
}
