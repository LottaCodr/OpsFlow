import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  FolderKanban,
  Grid2X2,
  List,
  MoreHorizontal,
  Pencil,
  Plus,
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
  SearchInput,
  Select,
  Status,
  formatDate,
  useResource,
  useToast,
} from "../ui";
import { ProjectForm, TaskForm } from "../forms";
import type { Project, Task } from "../types";

export default function Projects() {
  const { id } = useParams();
  return id ? <ProjectDetail id={Number(id)} /> : <ProjectList />;
}
function ProjectList() {
  const { org, role } = useApp();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [view, setView] = useState("grid");
  const [form, setForm] = useState(false);
  const { data, isLoading, error } = useResource<Project[]>(
    base(org) + "/projects",
    "projects",
    org,
  );
  const canManage = ["owner", "admin"].includes(role);
  if (isLoading) return <Loading />;
  if (error) return <ErrorBox message={error.message} />;
  const filtered = (data || []).filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) &&
      (!status || p.status === status),
  );
  return (
    <div className="page-enter">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> MAKE BIG THINGS HAPPEN
          </div>
          <h1>Projects</h1>
          <p>One place for every project, from first idea to final delivery.</p>
        </div>
        <div className="page-actions">
          {canManage && (
            <Button onClick={() => setForm(true)}>
              <Plus size={19} /> New project
            </Button>
          )}
        </div>
      </div>
      <div className="filters">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search projects…"
        />
        <Select
          aria-label="Filter projects by status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="on_hold">On hold</option>
          <option value="completed">Completed</option>
          <option value="archived">Archived</option>
        </Select>
        <div className="view-switch">
          <IconButton
            label="Grid view"
            onClick={() => setView("grid")}
            className={view === "grid" ? "selected" : ""}
          >
            <Grid2X2 size={18} />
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
      <div className={view === "grid" ? "project-grid" : "project-list"}>
        {filtered.map((p) => (
          <Link key={p.id} to={"/projects/" + p.id} className="project-card">
            <div className="project-card-top">
              <span
                className="project-icon"
                style={{ background: p.color + "20", color: p.color }}
              >
                <FolderKanban size={24} />
              </span>
              <Status value={p.status} />
            </div>
            <h2>{p.name}</h2>
            <p>{p.description || "No description yet."}</p>
            <div className="project-card-progress">
              <span>Progress</span>
              <strong>
                {p.tasks_count
                  ? Math.round(
                      ((p.completed_tasks_count || 0) / p.tasks_count) * 100,
                    )
                  : 0}
                %
              </strong>
            </div>
            <div className="progress large">
              <div>
                <i
                  style={{
                    width: `${p.tasks_count ? Math.round(((p.completed_tasks_count || 0) / p.tasks_count) * 100) : 0}%`,
                    background: p.color,
                  }}
                />
              </div>
            </div>
            <div className="project-card-footer">
              <span>
                <CalendarDays size={15} />
                {formatDate(p.due_date)}
              </span>
              <Avatar user={p.owner} size={28} />
            </div>
          </Link>
        ))}
      </div>
      {!filtered.length && (
        <Empty
          title="No projects found"
          description={
            search
              ? "Try another search."
              : "Create a project to start organizing work."
          }
          action={
            canManage && (
              <Button onClick={() => setForm(true)}>
                <Plus size={18} /> New project
              </Button>
            )
          }
        />
      )}{" "}
      {form && <ProjectForm onClose={() => setForm(false)} />}
    </div>
  );
}
function ProjectDetail({ id }: { id: number }) {
  const navigate = useNavigate();
  const { org, role } = useApp();
  const [form, setForm] = useState(false);
  const [task, setTask] = useState(false);
  const [remove, setRemove] = useState(false);
  const qc = useQueryClient();
  const toast = useToast();
  const p = useQuery({
    queryKey: ["project", org.id, id],
    queryFn: () => get<Project>(base(org) + "/projects/" + id),
  });
  const tasks = useQuery({
    queryKey: ["tasks", org.id, id],
    queryFn: () => get<Task[]>(base(org) + "/tasks?project_id=" + id),
  });
  if (p.isLoading) return <Loading />;
  if (p.error) return <ErrorBox message={p.error.message} />;
  if (!p.data) return null;
  const project = p.data;
  const canManage = ["owner", "admin"].includes(role);
  const canWrite = role !== "viewer";
  const deleteProject = async () => {
    try {
      await mutate(base(org) + "/projects/" + id, "DELETE");
      qc.invalidateQueries();
      toast("Project deleted.");
      navigate("/projects");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not delete project.");
    }
  };
  return (
    <div className="page-enter">
      <Link to="/projects" className="back-link">
        <ArrowLeft size={16} /> All projects
      </Link>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> PROJECT DETAILS
          </div>
          <h1>
            <span
              className="project-dot"
              style={{ background: project.color }}
            />
            {project.name}
          </h1>
          <p>{project.description || "No description yet."}</p>
        </div>
        <div className="page-actions">
          {canManage && (
            <>
              <Button variant="secondary" onClick={() => setForm(true)}>
                <Pencil size={17} /> Edit project
              </Button>
              <IconButton
                label="Delete project"
                onClick={() => setRemove(true)}
              >
                <Trash2 size={18} />
              </IconButton>
            </>
          )}
          {canWrite && (
            <Button onClick={() => setTask(true)}>
              <Plus size={18} /> Add task
            </Button>
          )}
        </div>
      </div>
      <div className="project-detail-meta">
        <Status value={project.status} />
        <span>
          <CalendarDays size={17} />
          {formatDate(project.due_date)}
        </span>
        <span>
          <Avatar user={project.owner} size={27} />
          {project.owner?.name || "Unassigned"}
        </span>
      </div>
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>
              Project tasks{" "}
              <span className="count-pill">{tasks.data?.length || 0}</span>
            </h2>
            <p>Every step toward a better outcome.</p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Task</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Assignee</th>
                <th>Due date</th>
              </tr>
            </thead>
            <tbody>
              {tasks.data?.map((t) => (
                <tr key={t.id}>
                  <td>
                    <Link className="table-title" to={"/tasks?task=" + t.id}>
                      {t.title}
                    </Link>
                  </td>
                  <td>
                    <Status value={t.status} />
                  </td>
                  <td>
                    <span className={"priority priority-" + t.priority}>
                      <i />
                      {t.priority}
                    </span>
                  </td>
                  <td>
                    <Avatar user={t.assignee} size={28} />
                  </td>
                  <td>{formatDate(t.due_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!tasks.data?.length && (
            <Empty
              title="No tasks yet"
              description="Add a task to get this project moving."
            />
          )}
        </div>
      </section>
      {form && <ProjectForm project={project} onClose={() => setForm(false)} />}{" "}
      {task && <TaskForm projectId={id} onClose={() => setTask(false)} />}{" "}
      {remove && (
        <Modal
          title="Delete this project?"
          description="This permanently deletes the project and its tasks."
          onClose={() => setRemove(false)}
        >
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setRemove(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={deleteProject}>
              Delete project
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
