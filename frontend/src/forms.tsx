import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, get, mutate } from "./api";
import { base, useApp } from "./context";
import { Button, Field, Modal, Select, useToast } from "./ui";
import type { Member, Organization, Project, Task } from "./types";

export function ProjectForm({
  project,
  onClose,
}: {
  project?: Project;
  onClose: () => void;
}) {
  const { org } = useApp();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const toast = useToast();
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await mutate(
        base(org) + "/projects" + (project ? "/" + project.id : ""),
        project ? "PATCH" : "POST",
        data,
      );
      qc.invalidateQueries();
      toast(project ? "Project updated!" : "Project created!");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save project.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title={project ? "Edit project" : "Create a project"}
      description={
        project
          ? "Keep the details that matter up to date."
          : "Give your team a clear place to move work forward."
      }
      onClose={onClose}
    >
      <form onSubmit={submit}>
        <Field label="Project name">
          <input
            name="name"
            required
            maxLength={150}
            defaultValue={project?.name}
            placeholder="e.g. Website redesign"
          />
        </Field>
        <Field label="Description">
          <textarea
            name="description"
            rows={3}
            defaultValue={project?.description}
            placeholder="What are we working toward?"
          />
        </Field>
        <div className="form-grid">
          <Field label="Status">
            <Select name="status" defaultValue={project?.status || "active"}>
              <option value="active">Active</option>
              <option value="on_hold">On hold</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </Select>
          </Field>
          <Field label="Due date">
            <input
              name="due_date"
              type="date"
              defaultValue={project?.due_date?.slice(0, 10)}
            />
          </Field>
        </div>
        <Field label="Project color">
          <input
            name="color"
            type="color"
            defaultValue={project?.color || "#7765f3"}
          />
        </Field>
        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}
        <div className="modal-actions">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={busy} type="submit">
            {busy ? "Saving…" : project ? "Save changes" : "Create project"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

const taskTransitions: Record<string, string[]> = {
  todo: ["in_progress", "blocked"],
  in_progress: ["todo", "in_review", "blocked"],
  in_review: ["in_progress", "done", "blocked"],
  done: ["in_progress"],
  blocked: ["todo", "in_progress", "in_review"],
};
export function TaskForm({
  task,
  projectId,
  onClose,
}: {
  task?: Task;
  projectId?: number;
  onClose: () => void;
}) {
  const allowed = (status: string) =>
    !task ||
    status === task.status ||
    taskTransitions[task.status]?.includes(status);
  const { org } = useApp();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const toast = useToast();
  const projects = useQuery({
    queryKey: ["projects", org.id],
    queryFn: () => get<Project[]>(base(org) + "/projects"),
  });
  const members = useQuery({
    queryKey: ["members", org.id],
    queryFn: () => get<Member[]>(base(org) + "/members"),
  });
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const payload = {
      ...data,
      assignee_id: data.assignee_id ? Number(data.assignee_id) : null,
      project_id: Number(data.project_id),
      due_date: data.due_date || null,
    };
    try {
      await mutate(
        base(org) + "/tasks" + (task ? "/" + task.id : ""),
        task ? "PATCH" : "POST",
        payload,
      );
      qc.invalidateQueries();
      toast(task ? "Task updated!" : "Task created!");
      onClose();
    } catch (e) {
      setError(
        e instanceof ApiError && e.errors
          ? Object.values(e.errors).flat().join(" ")
          : e instanceof Error
            ? e.message
            : "Could not save task.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title={task ? "Edit task" : "Create a task"}
      description="Small steps make big things happen."
      onClose={onClose}
    >
      <form onSubmit={submit}>
        <Field label="Task title">
          <input
            name="title"
            required
            maxLength={200}
            defaultValue={task?.title}
            placeholder="What needs to be done?"
          />
        </Field>
        <Field label="Description">
          <textarea
            name="description"
            rows={3}
            defaultValue={task?.description}
            placeholder="Add a little context for your team."
          />
        </Field>
        <div className="form-grid">
          <Field label="Project">
            <Select
              name="project_id"
              aria-label="Project"
              defaultValue={task?.project_id || projectId || ""}
              required
            >
              <option value="" disabled>
                Select a project
              </option>
              {projects.data?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Assignee">
            <Select name="assignee_id" defaultValue={task?.assignee_id || ""}>
              <option value="">Unassigned</option>
              {members.data?.map((m) => (
                <option key={m.id} value={m.user.id}>
                  {m.user.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select name="status" defaultValue={task?.status || "todo"}>
              <option value="todo" disabled={!allowed("todo")}>
                To do
              </option>
              <option value="in_progress" disabled={!allowed("in_progress")}>
                In progress
              </option>
              <option value="in_review" disabled={!allowed("in_review")}>
                In review
              </option>
              <option value="done" disabled={!allowed("done")}>
                Done
              </option>
              <option value="blocked" disabled={!allowed("blocked")}>
                Blocked
              </option>
            </Select>
          </Field>
          <Field label="Priority">
            <Select name="priority" defaultValue={task?.priority || "medium"}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </Select>
          </Field>
        </div>
        <Field label="Due date">
          <input
            name="due_date"
            type="date"
            defaultValue={task?.due_date?.slice(0, 10)}
          />
        </Field>
        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}
        <div className="modal-actions">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={busy} type="submit">
            {busy ? "Saving…" : task ? "Save changes" : "Create task"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function ApprovalForm({ onClose }: { onClose: () => void }) {
  const { org } = useApp();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const toast = useToast();
  const projects = useQuery({
    queryKey: ["projects", org.id],
    queryFn: () => get<Project[]>(base(org) + "/projects"),
  });
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await mutate(base(org) + "/approvals", "POST", {
        ...data,
        project_id: data.project_id ? Number(data.project_id) : null,
      });
      qc.invalidateQueries();
      toast("Approval requested!");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not request approval.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title="Request an approval"
      description="Get a clear decision from the right people."
      onClose={onClose}
    >
      <form onSubmit={submit}>
        <Field label="What needs approval?">
          <input
            name="title"
            required
            maxLength={200}
            placeholder="e.g. Launch campaign budget"
          />
        </Field>
        <Field label="Description">
          <textarea
            name="description"
            rows={4}
            placeholder="Explain what is being requested and why."
          />
        </Field>
        <Field label="Project (optional)">
          <Select name="project_id" defaultValue="">
            <option value="">No project</option>
            {projects.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}
        <div className="modal-actions">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={busy} type="submit">
            {busy ? "Submitting…" : "Request approval"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
