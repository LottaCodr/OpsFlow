import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Building2, Check, LogOut, ShieldCheck } from "lucide-react";
import { base, useApp } from "../context";
import { mutate } from "../api";
import { Button, ErrorBox, Field, Loading, useResource, useToast } from "../ui";
import type { Organization } from "../types";
export default function Settings() {
  const { org, user, role, refreshUser, logout } = useApp();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const qc = useQueryClient();
  const settings = useResource<Organization>(base(org), "organization", org);
  const canManage = ["owner", "admin"].includes(role);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await mutate(base(org), "PATCH", data);
      await refreshUser();
      qc.invalidateQueries();
      toast("Workspace updated!");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update workspace.");
    } finally {
      setBusy(false);
    }
  };
  if (settings.isLoading) return <Loading />;
  if (settings.error) return <ErrorBox message={settings.error.message} />;
  return (
    <div className="page-enter">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> MAKE IT YOURS
          </div>
          <h1>Settings</h1>
          <p>Manage your workspace and see how access works.</p>
        </div>
      </div>
      <div className="settings-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Workspace details</h2>
              <p>A familiar home for your team.</p>
            </div>
            <Building2 size={22} className="muted" />
          </div>
          <form onSubmit={submit}>
            <Field label="Workspace name">
              <input
                name="name"
                key={settings.data?.name}
                defaultValue={settings.data?.name || org.name}
                required
                maxLength={100}
                disabled={!canManage}
              />
            </Field>
            <Field label="Workspace ID">
              <input value={org.slug} disabled />
            </Field>
            <Field label="Plan">
              <input value={org.plan || "Pro"} disabled />
            </Field>
            {error && <div className="error-box">{error}</div>}
            {canManage && (
              <Button type="submit" disabled={busy}>
                <Check size={18} />
                {busy ? "Saving…" : "Save changes"}
              </Button>
            )}
          </form>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Access & security</h2>
              <p>Know what you can do in this workspace.</p>
            </div>
            <ShieldCheck size={22} className="muted" />
          </div>
          <div className="settings-security">
            <div>
              <span>Your role</span>
              <strong className="role-badge">{role}</strong>
            </div>
            <div>
              <span>Signed in as</span>
              <strong>{user.email}</strong>
            </div>
            <div>
              <span>Workspace isolation</span>
              <strong className="access-label">
                <i /> Enabled
              </strong>
            </div>
            <div>
              <span>Authentication</span>
              <strong>Laravel Sanctum</strong>
            </div>
            <p>
              Owners and admins manage projects, team access, and approvals.
              Members can collaborate on tasks. Viewers have read-only access.
            </p>
            <Button variant="secondary" onClick={logout}>
              <LogOut size={17} /> Sign out
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
