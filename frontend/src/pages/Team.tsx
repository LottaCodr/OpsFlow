import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Copy,
  Mail,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { base, useApp } from "../context";
import { mutate } from "../api";
import {
  Avatar,
  Button,
  Empty,
  ErrorBox,
  Field,
  IconButton,
  Loading,
  Modal,
  SearchInput,
  Select,
  Status,
  formatDate,
  useResource,
  useToast,
} from "../ui";
import type { Invitation, Member } from "../types";

export default function Team() {
  const { org, user, role } = useApp();
  const [search, setSearch] = useState("");
  const [invite, setInvite] = useState(false);
  const [link, setLink] = useState("");
  const [remove, setRemove] = useState<Member | null>(null);
  const [error, setError] = useState("");
  const qc = useQueryClient();
  const toast = useToast();
  const members = useResource<Member[]>(base(org) + "/members", "members", org);
  const canManage = ["owner", "admin"].includes(role);
  const invitations = useResource<Invitation[]>(
    base(org) + "/invitations",
    "invitations",
    org,
    canManage,
  );
  const change = async (member: Member, next: string) => {
    try {
      await mutate(base(org) + "/members/" + member.id, "PATCH", {
        role: next,
      });
      qc.invalidateQueries({ queryKey: ["members", org.id] });
      toast("Member role updated.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not update role.");
    }
  };
  const del = async () => {
    if (!remove) return;
    try {
      await mutate(base(org) + "/members/" + remove.id, "DELETE");
      qc.invalidateQueries({ queryKey: ["members", org.id] });
      setRemove(null);
      toast("Member removed.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not remove member.");
    }
  };
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const r = await mutate<Invitation>(
        base(org) + "/invitations",
        "POST",
        data,
      );
      setLink(window.location.origin + "/invite?token=" + r.token);
      qc.invalidateQueries({ queryKey: ["invitations", org.id] });
      toast("Invitation created!");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not invite member.");
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast("Invitation link copied!");
    } catch {
      toast("Copy the invitation link shown below.");
    }
  };
  const revoke = async (id: number) => {
    try {
      await mutate(base(org) + "/invitations/" + id, "DELETE");
      qc.invalidateQueries({ queryKey: ["invitations", org.id] });
      toast("Invitation revoked.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not revoke invitation.");
    }
  };
  const resend = async (id: number) => {
    try {
      const r = await mutate<Invitation>(
        base(org) + "/invitations/" + id + "/resend",
        "POST",
      );
      setLink(window.location.origin + "/invite?token=" + r.token);
      setInvite(true);
      qc.invalidateQueries({ queryKey: ["invitations", org.id] });
      toast("Invitation resent — share the new link.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not resend invitation.");
    }
  };
  if (members.isLoading) return <Loading />;
  if (members.error) return <ErrorBox message={members.error.message} />;
  const filtered = (members.data || []).filter(
    (m) =>
      m.user.name.toLowerCase().includes(search.toLowerCase()) ||
      m.user.email.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <div className="page-enter">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> BETTER TOGETHER
          </div>
          <h1>Team</h1>
          <p>
            Bring the right people together and give everyone the right access.
          </p>
        </div>
        <div className="page-actions">
          {canManage && (
            <Button
              onClick={() => {
                setInvite(true);
                setLink("");
              }}
            >
              <UserPlus size={19} /> Invite member
            </Button>
          )}
        </div>
      </div>
      <div className="filters">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search team members…"
        />
        <span className="muted">
          {members.data?.length || 0} people in this workspace
        </span>
      </div>
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>
              Workspace members{" "}
              <span className="count-pill">{members.data?.length || 0}</span>
            </h2>
            <p>Good work starts with good people.</p>
          </div>
          <Users size={21} className="muted" />
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Role</th>
                <th>Access</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => (
                <tr key={m.id}>
                  <td>
                    <div className="member-name">
                      <Avatar user={m.user} size={35} />
                      <div>
                        <strong>
                          {m.user.name}
                          {m.user.id === user.id && <small> (you)</small>}
                        </strong>
                        <small>{m.user.email}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    {canManage &&
                    m.role !== "owner" &&
                    m.user.id !== user.id ? (
                      <Select
                        aria-label={"Role for " + m.user.name}
                        value={m.role}
                        onChange={(e) => change(m, e.target.value)}
                      >
                        <option value="admin">Admin</option>
                        <option value="member">Member</option>
                        <option value="viewer">Viewer</option>
                      </Select>
                    ) : (
                      <span className="role-badge">{m.role}</span>
                    )}
                  </td>
                  <td>
                    <span className="access-label">
                      <i />
                      {m.role === "viewer" ? "Read only" : "Workspace access"}
                    </span>
                  </td>
                  <td>
                    {canManage &&
                      m.role !== "owner" &&
                      m.user.id !== user.id && (
                        <IconButton
                          label={"Remove " + m.user.name}
                          onClick={() => setRemove(m)}
                        >
                          <Trash2 size={17} />
                        </IconButton>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <Empty
              title="No members found"
              description="Try searching for a different name or email."
            />
          )}
        </div>
      </section>
      {canManage && (
        <section className="panel invitations-panel">
          <div className="panel-heading">
            <div>
              <h2>
                Pending invitations{" "}
                <span className="count-pill">
                  {invitations.data?.length || 0}
                </span>
              </h2>
              <p>Invitations expire after seven days.</p>
            </div>
            <Mail size={21} className="muted" />
          </div>
          {invitations.data?.map((i) => (
            <div className="invitation-row" key={i.id}>
              <span className="invitation-icon">
                <Mail size={19} />
              </span>
              <div>
                <strong>{i.email}</strong>
                <small>Expires {formatDate(i.expires_at)}</small>
              </div>
              <span className="role-badge">{i.role}</span>
              <Button variant="ghost" onClick={() => resend(i.id)}>
                Resend
              </Button>
              <Button variant="ghost" onClick={() => revoke(i.id)}>
                Revoke
              </Button>
            </div>
          ))}
          {!invitations.data?.length && (
            <Empty
              title="No pending invitations"
              description="Invite someone to bring them into the flow."
            />
          )}
        </section>
      )}
      {invite && (
        <Modal
          title="Invite a teammate"
          description="Share an invitation link with someone you’d like to work with."
          onClose={() => setInvite(false)}
        >
          {link ? (
            <>
              <div className="invite-success">
                <span>
                  <UserPlus size={28} />
                </span>
                <h3>Invitation ready!</h3>
                <p>
                  Share this link with your teammate. It expires in seven days.
                </p>
              </div>
              <Field label="Invitation link">
                <input
                  readOnly
                  value={link}
                  onFocus={(e) => e.target.select()}
                />
              </Field>
              <div className="modal-actions">
                <Button onClick={copy}>
                  <Copy size={17} /> Copy link
                </Button>
                <Button variant="secondary" onClick={() => setInvite(false)}>
                  Done
                </Button>
              </div>
            </>
          ) : (
            <form onSubmit={submit}>
              <Field label="Email address">
                <input
                  type="email"
                  name="email"
                  required
                  placeholder="teammate@company.com"
                />
              </Field>
              <Field label="Role">
                <Select name="role" defaultValue="member">
                  <option value="member">Member — collaborate on tasks</option>
                  <option value="admin">
                    Admin — manage projects and members
                  </option>
                  <option value="viewer">Viewer — read-only access</option>
                </Select>
              </Field>
              {error && <div className="error-box">{error}</div>}
              <div className="modal-actions">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setInvite(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">
                  <Mail size={17} /> Create invitation
                </Button>
              </div>
            </form>
          )}
        </Modal>
      )}
      {remove && (
        <Modal
          title="Remove this member?"
          description={
            remove.user.name + " will lose access to this workspace."
          }
          onClose={() => setRemove(null)}
        >
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setRemove(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={del}>
              Remove member
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
