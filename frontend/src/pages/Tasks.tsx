import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  CheckSquare,
  ChevronDown,
  Columns3,
  GripVertical,
  List,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { base, useApp } from "../context";
import { get, mutate } from "../api";
import {
  Avatar,
  Button,
  Empty,
  ErrorBox,
  Field,
  IconButton,
  Loading,
  Modal,
  Priority,
  SearchInput,
  Select,
  Status,
  formatDate,
  relative,
  usePaged,
  useResource,
  useToast,
} from "../ui";
import { TaskForm } from "../forms";
import type { Comment, Project, Task, TaskStatus } from "../types";

const columns: { id: TaskStatus; label: string; color: string }[] = [
  { id: "todo", label: "To do", color: "#94a0b3" },
  { id: "in_progress", label: "In progress", color: "#7765f3" },
  { id: "in_review", label: "In review", color: "#f0ad4f" },
  { id: "done", label: "Done", color: "#2cb496" },
  { id: "blocked", label: "Blocked", color: "#eb6b78" },
];
export default function Tasks() {
  const { org, user, role } = useApp();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [project, setProject] = useState("");
  const [mine, setMine] = useState(false);
  const [view, setView] = useState("board");
  const [newTask, setNewTask] = useState(false);
  const [params, setParams] = useSearchParams();
  const routeParams = useParams();
  const navigate = useNavigate();
  const taskId = params.get("task") || routeParams.id || null;
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState("");
  const qc = useQueryClient();
  const toast = useToast();
  const tasks = usePaged<Task>(base(org) + "/tasks?per_page=200", "tasks", org);
  const projects = useResource<Project[]>(
    base(org) + "/projects?per_page=100",
    "projects",
    org,
  );
  const canWrite = role !== "viewer";
  const filtered = tasks.items.filter(
    (t) =>
      t.title.toLowerCase().includes(search.toLowerCase()) &&
      (!status || t.status === status) &&
      (!project || String(t.project_id) === project) &&
      (!mine || t.assignee_id === user.id),
  );
  const move = async (id: number, next: TaskStatus) => {
    if (!canWrite) return;
    try {
      await mutate(base(org) + "/tasks/" + id, "PATCH", { status: next });
      qc.invalidateQueries();
      toast("Task moved!");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not move task.");
    }
  };
  const open = (id: number) => setParams({ task: String(id) });
  const closeDetail = () => navigate("/tasks", { replace: true });
  if (tasks.isLoading) return <Loading />;
  if (tasks.error) return <ErrorBox message={tasks.error.message} />;
  const loadMore = (
    <div className="load-more-row">
      {tasks.hasMore && (
        <Button
          variant="secondary"
          onClick={tasks.loadMore}
          disabled={tasks.loadingMore}
        >
          {tasks.loadingMore ? "Loading…" : "Load more"}
        </Button>
      )}
      {tasks.meta && tasks.items.length < tasks.meta.total && (
        <span className="muted">
          Showing {tasks.items.length} of {tasks.meta.total} tasks
        </span>
      )}
    </div>
  );
  return (
    <div className="page-enter">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> SMALL STEPS, BIG PROGRESS
          </div>
          <h1>Tasks</h1>
          <p>Turn plans into progress, one task at a time.</p>
        </div>
        <div className="page-actions">
          {canWrite && (
            <Button onClick={() => setNewTask(true)}>
              <Plus size={19} /> New task
            </Button>
          )}
        </div>
      </div>
      <div className="filters">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search tasks…"
        />
        <Select
          aria-label="Filter tasks by project"
          value={project}
          onChange={(e) => setProject(e.target.value)}
        >
          <option value="">All projects</option>
          {projects.data?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Filter tasks by status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          {columns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </Select>
        <button
          className={mine ? "filter-toggle active" : "filter-toggle"}
          onClick={() => setMine(!mine)}
        >
          <Avatar user={user} size={21} /> Assigned to me
        </button>
        <div className="view-switch">
          <IconButton
            label="Board view"
            onClick={() => setView("board")}
            className={view === "board" ? "selected" : ""}
          >
            <Columns3 size={18} />
          </IconButton>
          <IconButton
            label="List view"
            onClick={() => setView("list")}
            className={view === "list" ? "selected" : ""}
          >
            <List size={19} />
          </IconButton>
        </div>
      </div>
      {view === "board" ? (
        <div className="kanban">
          {columns.map((col) => (
            <section
              key={col.id}
              className={
                "kanban-column " + (over === col.id ? "drop-over" : "")
              }
              onDragOver={(e) => {
                if (canWrite) {
                  e.preventDefault();
                  setOver(col.id);
                }
              }}
              onDragLeave={() => setOver("")}
              onDrop={(e) => {
                e.preventDefault();
                if (drag) {
                  move(drag, col.id);
                  setDrag(null);
                  setOver("");
                }
              }}
            >
              <div className="kanban-heading">
                <div>
                  <i style={{ background: col.color }} />
                  <strong>{col.label}</strong>
                  <span>
                    {filtered.filter((t) => t.status === col.id).length}
                  </span>
                </div>
                {canWrite && (
                  <IconButton
                    label={"Add " + col.label + " task"}
                    onClick={() => setNewTask(true)}
                  >
                    <Plus size={17} />
                  </IconButton>
                )}
              </div>
              <div className="kanban-items">
                {filtered
                  .filter((t) => t.status === col.id)
                  .map((t) => (
                    <article
                      key={t.id}
                      className={
                        "task-card " + (drag === t.id ? "dragging" : "")
                      }
                      draggable={canWrite}
                      onDragStart={() => setDrag(t.id)}
                      onDragEnd={() => {
                        setDrag(null);
                        setOver("");
                      }}
                    >
                      <div className="task-card-top">
                        <span
                          className="task-project"
                          style={{ color: t.project?.color }}
                        >
                          <i style={{ background: t.project?.color }} />
                          {t.project?.name || "No project"}
                        </span>
                        <button
                          aria-label={"Open " + t.title}
                          onClick={() => open(t.id)}
                        >
                          <MoreHorizontal size={19} />
                        </button>
                      </div>
                      <button className="task-title" onClick={() => open(t.id)}>
                        {t.title}
                      </button>
                      <div className="task-card-bottom">
                        <Priority value={t.priority} />
                        <span>
                          <CalendarDays size={13} />
                          {formatDate(t.due_date)}
                        </span>
                        <Avatar user={t.assignee} size={25} />
                      </div>
                    </article>
                  ))}
                {!filtered.some((t) => t.status === col.id) && (
                  <div className="kanban-empty">No tasks here yet.</div>
                )}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <section className="panel">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Project</th>
                  <th>Status</th>
                  <th>Priority</th>
                  <th>Assignee</th>
                  <th>Due date</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <button
                        className="table-title"
                        onClick={() => open(t.id)}
                      >
                        {t.title}
                      </button>
                    </td>
                    <td>{t.project?.name || "—"}</td>
                    <td>
                      <Status value={t.status} />
                    </td>
                    <td>
                      <Priority value={t.priority} />
                    </td>
                    <td>
                      <Avatar user={t.assignee} size={28} />
                    </td>
                    <td>{formatDate(t.due_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filtered.length && (
              <Empty
                title="No matching tasks"
                description="Try changing your filters."
              />
            )}
          </div>
        </section>
      )}
      {newTask && <TaskForm onClose={() => setNewTask(false)} />} {loadMore}
      {taskId && <TaskDetail id={Number(taskId)} onClose={closeDetail} />}
    </div>
  );
}

function TaskDetail({ id, onClose }: { id: number; onClose: () => void }) {
  const { org, user, role } = useApp();
  const [edit, setEdit] = useState(false);
  const [remove, setRemove] = useState(false);
  const [body, setBody] = useState("");
  const [editingComment, setEditingComment] = useState<number | null>(null);
  const [editBody, setEditBody] = useState("");
  const [error, setError] = useState("");
  const qc = useQueryClient();
  const toast = useToast();
  const task = useQuery({
    queryKey: ["task", org.id, id],
    queryFn: () => get<Task>(base(org) + "/tasks/" + id),
  });
  const comments = useQuery({
    queryKey: ["comments", org.id, id],
    queryFn: () => get<Comment[]>(base(org) + "/tasks/" + id + "/comments"),
  });
  const canWrite = role !== "viewer";
  const canManage = ["owner", "admin"].includes(role);
  const saveEdit = async (e: React.FormEvent, commentId: number) => {
    e.preventDefault();
    setError("");
    try {
      await mutate(
        base(org) + "/tasks/" + id + "/comments/" + commentId,
        "PATCH",
        { body: editBody },
      );
      setEditingComment(null);
      qc.invalidateQueries({ queryKey: ["comments", org.id, id] });
      toast("Comment updated.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update comment.");
    }
  };
  const removeComment = async (commentId: number) => {
    try {
      await mutate(
        base(org) + "/tasks/" + id + "/comments/" + commentId,
        "DELETE",
      );
      qc.invalidateQueries({ queryKey: ["comments", org.id, id] });
      toast("Comment deleted.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete comment.");
    }
  };
  const post = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await mutate(base(org) + "/tasks/" + id + "/comments", "POST", { body });
      setBody("");
      qc.invalidateQueries({ queryKey: ["comments", org.id, id] });
      toast("Comment added!");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add comment.");
    }
  };
  const del = async () => {
    try {
      await mutate(base(org) + "/tasks/" + id, "DELETE");
      qc.invalidateQueries();
      toast("Task deleted.");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete task.");
    }
  };
  if (edit && task.data)
    return (
      <TaskForm
        task={task.data}
        onClose={() => {
          setEdit(false);
          qc.invalidateQueries({ queryKey: ["task", org.id, id] });
        }}
      />
    );
  return (
    <Modal
      title={task.data?.title || "Task details"}
      description={task.data?.project?.name}
      onClose={onClose}
      wide
    >
      {task.isLoading ? (
        <Loading />
      ) : task.error ? (
        <ErrorBox message={task.error.message} />
      ) : (
        task.data && (
          <>
            <div className="task-detail-meta">
              <Status value={task.data.status} />
              <Priority value={task.data.priority} />
              <span>
                <CalendarDays size={16} />
                {formatDate(task.data.due_date)}
              </span>
              <span>
                <Avatar user={task.data.assignee} size={25} />
                {task.data.assignee?.name || "Unassigned"}
              </span>
            </div>
            <p className="task-description">
              {task.data.description || "No description has been added yet."}
            </p>
            <div className="comments">
              <h3>
                <MessageSquare size={18} /> Comments{" "}
                <span className="count-pill">{comments.data?.length || 0}</span>
              </h3>
              {comments.data?.map((c) => (
                <div className="comment" key={c.id}>
                  <Avatar user={c.user} size={29} />
                  <div>
                    <strong>
                      {c.user?.name || "Someone"}{" "}
                      <small>{relative(c.created_at)}</small>
                    </strong>
                    {editingComment === c.id ? (
                      <form onSubmit={(e) => saveEdit(e, c.id)}>
                        <textarea
                          rows={2}
                          required
                          value={editBody}
                          onChange={(e) => setEditBody(e.target.value)}
                        />
                        <div className="comment-edit-actions">
                          <Button type="submit">Save</Button>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setEditingComment(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <p>{c.body}</p>
                        {(c.user?.id === user.id || canManage) && (
                          <div className="comment-actions">
                            {c.user?.id === user.id && (
                              <button
                                onClick={() => {
                                  setEditingComment(c.id);
                                  setEditBody(c.body);
                                }}
                              >
                                Edit
                              </button>
                            )}
                            <button onClick={() => removeComment(c.id)}>
                              Delete
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
              {!comments.data?.length && (
                <p className="muted">
                  No comments yet. Start the conversation.
                </p>
              )}
              {canWrite && (
                <form onSubmit={post}>
                  <Field label="Add a comment">
                    <textarea
                      rows={3}
                      required
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      placeholder="Share an update or ask a question…"
                    />
                  </Field>
                  <Button type="submit">
                    <Send size={16} /> Comment
                  </Button>
                </form>
              )}
            </div>
            {error && <div className="error-box">{error}</div>}
            <div className="modal-actions">
              {canWrite && (
                <>
                  <Button variant="danger" onClick={() => setRemove(true)}>
                    <Trash2 size={16} /> Delete
                  </Button>
                  <Button variant="secondary" onClick={() => setEdit(true)}>
                    <Pencil size={16} /> Edit task
                  </Button>
                </>
              )}
              <Button onClick={onClose}>Done</Button>
            </div>
            {remove && (
              <div className="inline-confirm">
                <span>Delete this task permanently?</span>
                <Button variant="danger" onClick={del}>
                  Yes, delete
                </Button>
                <Button variant="secondary" onClick={() => setRemove(false)}>
                  Cancel
                </Button>
              </div>
            )}
          </>
        )
      )}
    </Modal>
  );
}
