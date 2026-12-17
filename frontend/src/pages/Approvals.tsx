import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CheckCircle2,
  Clock3,
  Plus,
  ShieldCheck,
  X,
} from "lucide-react";
import { base, useApp } from "../context";
import { mutate } from "../api";
import {
  Avatar,
  Button,
  Empty,
  ErrorBox,
  Field,
  Loading,
  Modal,
  Status,
  formatDate,
  useResource,
  useToast,
} from "../ui";
import { ApprovalForm } from "../forms";
import type { Approval } from "../types";

export default function Approvals() {
  const { org, user, role } = useApp();
  const [tab, setTab] = useState("pending");
  const [form, setForm] = useState(false);
  const [decision, setDecision] = useState<{
    approval: Approval;
    status: "approved" | "rejected";
  } | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const qc = useQueryClient();
  const toast = useToast();
  const approvals = useResource<Approval[]>(
    base(org) + "/approvals",
    "approvals",
    org,
  );
  const canManage = ["owner", "admin"].includes(role);
  const canWrite = role !== "viewer";
  const decide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decision) return;
    setError("");
    try {
      await mutate(
        base(org) + "/approvals/" + decision.approval.id + "/decision",
        "POST",
        { status: decision.status, decision_note: note },
      );
      qc.invalidateQueries();
      toast(
        decision.status === "approved"
          ? "Approval granted!"
          : "Approval rejected.",
      );
      setDecision(null);
      setNote("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not record decision.");
    }
  };
  if (approvals.isLoading) return <Loading />;
  if (approvals.error) return <ErrorBox message={approvals.error.message} />;
  const data = approvals.data || [];
  const filtered = data.filter((a) => tab === "all" || a.status === tab);
  return (
    <div className="page-enter">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> CLEAR DECISIONS, BETTER WORK
          </div>
          <h1>Approvals</h1>
          <p>
            Keep important decisions moving with a clear record of every
            sign-off.
          </p>
        </div>
        <div className="page-actions">
          {canWrite && (
            <Button onClick={() => setForm(true)}>
              <Plus size={19} /> Request approval
            </Button>
          )}
        </div>
      </div>
      <div className="tabs">
        {["pending", "approved", "rejected", "all"].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => setTab(t)}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}{" "}
            <span>
              {t === "all"
                ? data.length
                : data.filter((a) => a.status === t).length}
            </span>
          </button>
        ))}
      </div>
      <section className="panel approval-panel">
        <div className="panel-heading">
          <div>
            <h2>
              {tab === "all"
                ? "All approvals"
                : tab.charAt(0).toUpperCase() + tab.slice(1) + " approvals"}
            </h2>
            <p>Good decisions deserve a little visibility.</p>
          </div>
          <ShieldCheck size={21} className="muted" />
        </div>
        <div className="approval-list">
          {filtered.map((a) => (
            <article key={a.id} className="approval-item">
              <div className="approval-symbol">
                <ShieldCheck size={22} />
              </div>
              <div className="approval-main">
                <h3>{a.title}</h3>
                <p>{a.description || "No additional details provided."}</p>
                <div>
                  <Avatar user={a.requester} size={23} />
                  <span>{a.requester?.name || "Someone"}</span>
                  <i /> <span>{a.project?.name || "No project"}</span>
                  <i />
                  <span>{formatDate(a.created_at)}</span>
                </div>
              </div>
              <Status value={a.status} />
              {a.status === "pending" && canManage && (
                <div className="approval-actions">
                  <Button
                    variant="secondary"
                    disabled={a.requester?.id === user.id}
                    title={
                      a.requester?.id === user.id
                        ? "You cannot decide your own request."
                        : undefined
                    }
                    onClick={() => {
                      setDecision({ approval: a, status: "rejected" });
                      setError("");
                    }}
                  >
                    <X size={16} /> Reject
                  </Button>
                  <Button
                    disabled={a.requester?.id === user.id}
                    title={
                      a.requester?.id === user.id
                        ? "You cannot decide your own request."
                        : undefined
                    }
                    onClick={() => {
                      setDecision({ approval: a, status: "approved" });
                      setError("");
                    }}
                  >
                    <Check size={16} /> Approve
                  </Button>
                </div>
              )}
            </article>
          ))}
        </div>
        {!filtered.length && (
          <Empty
            title={
              tab === "pending"
                ? "Nothing waiting for approval"
                : "No approvals here"
            }
            description={
              tab === "pending"
                ? "You’re all caught up. Great work!"
                : "Requests will appear here as they move through the workflow."
            }
          />
        )}
      </section>
      {form && <ApprovalForm onClose={() => setForm(false)} />}{" "}
      {decision && (
        <Modal
          title={
            decision.status === "approved"
              ? "Approve this request?"
              : "Reject this request?"
          }
          description={decision.approval.title}
          onClose={() => setDecision(null)}
        >
          <form onSubmit={decide}>
            <Field label="Decision note (optional)">
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add context for the requester."
              />
            </Field>
            {error && <div className="error-box">{error}</div>}
            <div className="modal-actions">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDecision(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant={decision.status === "rejected" ? "danger" : "primary"}
              >
                {decision.status === "approved"
                  ? "Approve request"
                  : "Reject request"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
