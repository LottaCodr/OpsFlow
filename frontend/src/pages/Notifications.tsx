import { useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { base, useApp } from "../context";
import { mutate } from "../api";
import {
  Button,
  Empty,
  ErrorBox,
  Loading,
  relative,
  usePaged,
  useToast,
} from "../ui";
import type { Notification } from "../types";
export default function Notifications() {
  const { org } = useApp();
  const qc = useQueryClient();
  const toast = useToast();
  const {
    items: data,
    isLoading,
    error,
    hasMore,
    loadingMore,
    loadMore,
    meta,
  } = usePaged<Notification>(
    base(org) + "/notifications",
    "notifications",
    org,
  );
  const read = async (id?: number) => {
    try {
      await mutate(base(org) + "/notifications/read", "POST", id ? { id } : {});
      qc.invalidateQueries({ queryKey: ["notifications", org.id] });
      qc.invalidateQueries({ queryKey: ["unread-count", org.id] });
      if (!id) toast("All notifications marked as read.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not mark as read.");
    }
  };
  const remove = async (id: number) => {
    try {
      await mutate(base(org) + "/notifications/" + id, "DELETE");
      qc.invalidateQueries({ queryKey: ["notifications", org.id] });
      qc.invalidateQueries({ queryKey: ["unread-count", org.id] });
      toast("Notification deleted.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not delete notification.");
    }
  };
  if (isLoading) return <Loading />;
  if (error) return <ErrorBox message={error.message} />;
  return (
    <div className="page-enter">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> STAY IN THE LOOP
          </div>
          <h1>Notifications</h1>
          <p>Important updates, without the noise.</p>
        </div>
        <div className="page-actions">
          <Button variant="secondary" onClick={() => read()}>
            <CheckCheck size={18} /> Mark all as read
          </Button>
        </div>
      </div>
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Latest updates</h2>
            <p>Good things are happening around you.</p>
          </div>
          <Bell size={21} className="muted" />
        </div>
        <div className="notification-list">
          {data.map((n) => (
            <article key={n.id} className={n.read_at ? "" : "unread"}>
              <div className="notification-icon">
                <Bell size={19} />
              </div>
              <div>
                <strong>{n.title}</strong>
                <p>{n.body || "There is a new update in your workspace."}</p>
                <small>{relative(n.created_at)}</small>
              </div>
              <div className="notification-actions">
                {!n.read_at && (
                  <button onClick={() => read(n.id)}>Mark as read</button>
                )}
                <button
                  aria-label="Delete notification"
                  className="notification-delete"
                  onClick={() => remove(n.id)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </article>
          ))}
        </div>
        {!data.length && (
          <Empty
            title="You’re all caught up"
            description="New notifications will show up here."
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
            Showing {data.length} of {meta.total}
          </span>
        )}
      </div>
    </div>
  );
}
