import { useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { base, useApp } from "../context";
import { mutate } from "../api";
import {
  Button,
  Empty,
  ErrorBox,
  Loading,
  relative,
  useResource,
  useToast,
} from "../ui";
import type { Notification } from "../types";
export default function Notifications() {
  const { org } = useApp();
  const qc = useQueryClient();
  const toast = useToast();
  const notifications = useResource<Notification[]>(
    base(org) + "/notifications",
    "notifications",
    org,
  );
  const read = async (id?: number) => {
    try {
      await mutate(base(org) + "/notifications/read", "POST", id ? { id } : {});
      qc.invalidateQueries({ queryKey: ["notifications", org.id] });
      if (!id) toast("All notifications marked as read.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not mark as read.");
    }
  };
  if (notifications.isLoading) return <Loading />;
  if (notifications.error)
    return <ErrorBox message={notifications.error.message} />;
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
          {notifications.data?.map((n) => (
            <article key={n.id} className={n.read_at ? "" : "unread"}>
              <div className="notification-icon">
                <Bell size={19} />
              </div>
              <div>
                <strong>{n.title}</strong>
                <p>{n.body || "There is a new update in your workspace."}</p>
                <small>{relative(n.created_at)}</small>
              </div>
              {!n.read_at && (
                <button onClick={() => read(n.id)}>Mark as read</button>
              )}
            </article>
          ))}
        </div>
        {!notifications.data?.length && (
          <Empty
            title="You’re all caught up"
            description="New notifications will show up here."
          />
        )}
      </section>
    </div>
  );
}
