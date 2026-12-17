import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { UserPlus } from "lucide-react";
import { useApp } from "../context";
import { mutate } from "../api";
import { Button, Empty, Field, useToast } from "../ui";
import type { Organization } from "../types";
export default function Invite() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get("token") || "");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const { user, refreshUser, switchOrg, logout } = useApp();
  const toast = useToast();
  const accept = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const r = await mutate<Organization>("/invitations/accept", "POST", {
        token,
      });
      await refreshUser();
      switchOrg(r.data);
      setDone(true);
      toast("You joined the workspace!");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not accept invitation.");
    }
  };
  return (
    <div className="page-enter">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> BETTER TOGETHER
          </div>
          <h1>Join a workspace</h1>
          <p>Accept an invitation to work with your team.</p>
        </div>
      </div>
      <section className="panel invite-panel">
        {done ? (
          <Empty
            title="Welcome aboard!"
            description="You’re now part of the workspace."
          />
        ) : (
          <>
            <div className="invite-success">
              <span>
                <UserPlus size={29} />
              </span>
              <h3>You’re invited.</h3>
              <p>
                Sign in with the email address the invitation was sent to.
                You’re currently signed in as {user.email}.
              </p>
            </div>
            <form onSubmit={accept}>
              <Field label="Invitation token">
                <input
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  required
                  minLength={64}
                  maxLength={64}
                />
              </Field>
              {error && <div className="error-box">{error}</div>}
              <Button type="submit">Accept invitation</Button>
              <Button type="button" variant="secondary" onClick={logout}>
                Sign out to use another account
              </Button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
