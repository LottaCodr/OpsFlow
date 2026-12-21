import { useState } from "react";
import {
  Activity as ActivityIcon,
  CheckCircle2,
  FolderKanban,
  MessageSquare,
  ShieldCheck,
  Users,
} from "lucide-react";
import { base, useApp } from "../context";
import {
  Avatar,
  Button,
  Empty,
  ErrorBox,
  Loading,
  SearchInput,
  formatDate,
  relative,
  usePaged,
} from "../ui";
import type { Activity } from "../types";
const icons: Record<string, typeof ActivityIcon> = {
  task: CheckCircle2,
  approval: ShieldCheck,
  project: FolderKanban,
  comment: MessageSquare,
  member: Users,
  invitation: Users,
};
export default function ActivityPage() {
  const { org } = useApp();
  const [search, setSearch] = useState("");
  const {
    items: data,
    isLoading,
    error,
    hasMore,
    loadingMore,
    loadMore,
    meta,
  } = usePaged<Activity>(base(org) + "/activity", "activity", org);
  if (isLoading) return <Loading />;
  if (error) return <ErrorBox message={error.message} />;
  const filtered = (data || []).filter((a) =>
    (a.action + " " + a.user?.name + " " + a.metadata?.title)
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <div className="page-enter">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> NOTHING GETS LOST
          </div>
          <h1>Activity</h1>
          <p>
            A clear, chronological record of what’s happening across your
            workspace.
          </p>
        </div>
      </div>
      <div className="filters">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search activity…"
        />
      </div>
      <section className="panel activity-page">
        <div className="panel-heading">
          <div>
            <h2>Workspace timeline</h2>
            <p>Every action tells part of the story.</p>
          </div>
          <ActivityIcon size={21} className="muted" />
        </div>
        <div className="timeline">
          {filtered.map((a) => {
            const Icon = icons[a.action.split(".")[0]] || ActivityIcon;
            return (
              <article key={a.id}>
                <div className="timeline-icon">
                  <Icon size={20} />
                </div>
                <div>
                  <strong>
                    {a.user?.name || "Someone"}{" "}
                    <span>
                      {a.action.replaceAll("_", " ").replaceAll(".", " · ")}
                    </span>
                  </strong>
                  <p>
                    {a.metadata?.title ||
                      a.metadata?.email ||
                      a.metadata?.name ||
                      "Workspace updated."}
                  </p>
                </div>
                <span>
                  {relative(a.created_at)}
                  <small>{formatDate(a.created_at)}</small>
                </span>
              </article>
            );
          })}
        </div>
        {!filtered.length && (
          <Empty
            title="No activity found"
            description="Updates will appear here as your team works."
          />
        )}
      </section>
      <div className="load-more-row">
        {hasMore && (
          <Button variant="secondary" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? "Loading…" : "Load more"}
          </Button>
        )}
        {meta && data.length < meta.total && (
          <span className="muted">
            Showing {data.length} of {meta.total} events
          </span>
        )}
      </div>
    </div>
  );
}
