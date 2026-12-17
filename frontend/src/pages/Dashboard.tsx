import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Clock3,
  FolderKanban,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { base, useApp } from "../context";
import { download } from "../api";
import {
  Avatar,
  Button,
  Empty,
  ErrorBox,
  Loading,
  Priority,
  Status,
  formatDate,
  relative,
  useResource,
  useToast,
} from "../ui";
import type { Dashboard as DashboardData } from "../types";
import { ProjectForm } from "../forms";

const chartColors = ["#7765f3", "#38bfa7", "#f0ad4f", "#a6adbd"];
const hour = new Date().getHours();
const greeting =
  hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
export default function Dashboard() {
  const { org, user, role } = useApp();
  const [newProject, setNewProject] = useState(false);
  const toast = useToast();
  const { data, isLoading, error } = useResource<DashboardData>(
    base(org) + "/dashboard",
    "dashboard",
    org,
  );
  const canManage = ["owner", "admin"].includes(role);
  if (isLoading) return <Loading />;
  if (error) return <ErrorBox message={error.message} />;
  if (!data) return null;
  const byStatus = [
    {
      name: "Active",
      value: data.projects.filter((p) => p.status === "active").length,
    },
    {
      name: "Completed",
      value: data.projects.filter((p) => p.status === "completed").length,
    },
    {
      name: "On hold",
      value: data.projects.filter((p) => p.status === "on_hold").length,
    },
    {
      name: "Archived",
      value: data.projects.filter((p) => p.status === "archived").length,
    },
  ];
  const total = byStatus.reduce((n, s) => n + s.value, 0);
  const exportTasks = async () => {
    try {
      await download(base(org) + "/export/tasks");
      toast("Your report is downloading.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Export failed.");
    }
  };
  return (
    <div className="dashboard page-enter">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> YOUR WORKSPACE AT A GLANCE
          </div>
          <h1>
            {greeting}, {user.name.split(" ")[0]}{" "}
            <span className="greeting-mark">✳</span>
          </h1>
          <p>Here’s what’s happening with your team today.</p>
        </div>
        <div className="page-actions">
          <Button variant="secondary" onClick={exportTasks}>
            <ArrowDownToLine size={17} /> Export report
          </Button>
          {canManage && (
            <Button onClick={() => setNewProject(true)}>
              <Plus size={19} /> New project
            </Button>
          )}
        </div>
      </div>
      <div className="stats-grid">
        <Stat
          title="Active projects"
          value={data.stats.projects}
          icon={FolderKanban}
          color="purple"
          detail="Projects moving forward"
        />
        <Stat
          title="Tasks completed"
          value={data.stats.completed}
          icon={CheckCircle2}
          color="green"
          detail={`${data.stats.total_tasks} total tasks in your workspace`}
        />
        <Stat
          title="Pending approvals"
          value={data.stats.pending}
          icon={ShieldCheck}
          color="orange"
          detail="Waiting for a decision"
        />
        <Stat
          title="Team members"
          value={data.stats.members}
          icon={Users}
          color="blue"
          detail="People making it happen"
        />
      </div>
      <div className="dashboard-charts">
        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Task activity</h2>
              <p>A little progress, every day.</p>
            </div>
            <span className="period">
              <CalendarDays size={15} /> Last 7 days
            </span>
          </div>
          <div className="chart-legend">
            <span>
              <i style={{ background: "#7765f3" }} /> Created
            </span>
            <span>
              <i style={{ background: "#37bca3" }} /> Completed
            </span>
          </div>
          <div className="area-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data.chart}
                margin={{ top: 12, right: 14, left: -25, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="createdGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#7765f3" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="#7765f3" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="#edf0f5"
                  strokeDasharray="3 4"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#8791a4", fontSize: 11 }}
                  dy={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                  tick={{ fill: "#8791a4", fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #edf0f5",
                    fontSize: 12,
                  }}
                />
                <Area
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="created"
                  stroke="#7765f3"
                  strokeWidth={2.5}
                  fill="url(#createdGradient)"
                  activeDot={{ r: 5 }}
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  stroke="#37bca3"
                  strokeWidth={2.5}
                  fill="transparent"
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="panel project-status">
          <div className="panel-heading">
            <div>
              <h2>Project status</h2>
              <p>See where things stand.</p>
            </div>
            <CircleDot size={19} className="muted" />
          </div>
          <div className="donut-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  isAnimationActive={false}
                  data={total ? byStatus : [{ name: "No projects", value: 1 }]}
                  dataKey="value"
                  innerRadius={62}
                  outerRadius={79}
                  paddingAngle={total ? 5 : 0}
                  stroke="none"
                  startAngle={90}
                  endAngle={-270}
                >
                  {(total ? byStatus : [{ name: "No projects" }]).map(
                    (s, i) => (
                      <Cell
                        key={s.name}
                        fill={total ? chartColors[i] : "#eef0f5"}
                      />
                    ),
                  )}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #edf0f5",
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center">
              <strong>{total}</strong>
              <span>Total projects</span>
            </div>
          </div>
          <div className="donut-legend">
            {byStatus.map((s, i) => (
              <div key={s.name}>
                <span>
                  <i style={{ background: chartColors[i] }} />
                  {s.name}
                </span>
                <strong>{s.value}</strong>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="dashboard-bottom">
        <section className="panel projects-panel">
          <div className="panel-heading">
            <div>
              <h2>
                Projects{" "}
                <span className="count-pill">{data.projects.length}</span>
              </h2>
              <p>Big ideas, moving forward.</p>
            </div>
            <Link className="text-link" to="/projects">
              View all <ArrowRight size={15} />
            </Link>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Project name</th>
                  <th>Status</th>
                  <th>Progress</th>
                  <th>Due date</th>
                  <th>Owner</th>
                </tr>
              </thead>
              <tbody>
                {data.projects.slice(0, 5).map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link to={"/projects/" + p.id} className="project-name">
                        <span
                          className="project-icon"
                          style={{ background: p.color + "20", color: p.color }}
                        >
                          <FolderKanban size={17} />
                        </span>
                        <span>
                          <strong>{p.name}</strong>
                          <small>{p.tasks_count || 0} tasks</small>
                        </span>
                      </Link>
                    </td>
                    <td>
                      <Status value={p.status} />
                    </td>
                    <td>
                      <div className="progress">
                        <div>
                          <i
                            style={{
                              width: `${p.tasks_count ? Math.round(((p.completed_tasks_count || 0) / p.tasks_count) * 100) : 0}%`,
                              background: p.color,
                            }}
                          />
                        </div>
                        <span>
                          {p.tasks_count
                            ? Math.round(
                                ((p.completed_tasks_count || 0) /
                                  p.tasks_count) *
                                  100,
                              )
                            : 0}
                          %
                        </span>
                      </div>
                    </td>
                    <td>{formatDate(p.due_date)}</td>
                    <td>
                      <Avatar user={p.owner} size={28} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.projects.length && (
              <Empty
                title="No projects yet"
                description="Create your first project to get things moving."
              />
            )}
          </div>
        </section>
        <section className="panel upcoming-panel">
          <div className="panel-heading">
            <div>
              <h2>Upcoming tasks</h2>
              <p>Keep an eye on what’s next.</p>
            </div>
            <Link className="text-link" to="/tasks">
              View all <ArrowRight size={15} />
            </Link>
          </div>
          <div className="upcoming-list">
            {data.tasks.slice(0, 4).map((t) => (
              <Link
                key={t.id}
                to={"/tasks?task=" + t.id}
                className="upcoming-item"
              >
                <span className={"task-check task-check-" + t.status}>
                  <CheckCircle2 size={18} />
                </span>
                <div>
                  <strong>{t.title}</strong>
                  <small>
                    <span style={{ color: t.project?.color }}>●</span>{" "}
                    {t.project?.name || "No project"}
                  </small>
                </div>
                <span className="upcoming-date">
                  <Clock3 size={13} />
                  {formatDate(t.due_date)}
                </span>
              </Link>
            ))}
            {!data.tasks.length && (
              <Empty
                title="All clear!"
                description="No upcoming tasks right now."
              />
            )}
          </div>
          <Link to="/approvals" className="approvals-callout">
            <span>
              <ShieldCheck size={18} />
            </span>
            <div>
              <strong>{data.stats.pending} approvals need attention</strong>
              <small>Keep decisions moving.</small>
            </div>
            <ChevronRight size={18} />
          </Link>
        </section>
      </div>
      <section className="panel activity-panel">
        <div className="panel-heading">
          <div>
            <h2>Recent activity</h2>
            <p>The latest from across your workspace.</p>
          </div>
          <Link className="text-link" to="/activity">
            View activity <ArrowRight size={15} />
          </Link>
        </div>
        <div className="activity-strip">
          {data.activity.slice(0, 4).map((a) => (
            <div key={a.id}>
              <Avatar user={a.user} size={30} />
              <div>
                <strong>{a.user?.name || "Someone"}</strong>
                <small>
                  {a.action.replaceAll("_", " ")} · {a.metadata?.title || ""}
                </small>
              </div>
              <span>{relative(a.created_at)}</span>
            </div>
          ))}
          {!data.activity.length && (
            <Empty
              title="It’s quiet here"
              description="Workspace updates will appear as your team works."
            />
          )}
        </div>
      </section>
      {newProject && <ProjectForm onClose={() => setNewProject(false)} />}
    </div>
  );
}
function Stat({
  title,
  value,
  icon: Icon,
  color,
  detail,
}: {
  title: string;
  value: number;
  icon: typeof FolderKanban;
  color: string;
  detail: string;
}) {
  return (
    <section className={"stat-card stat-" + color}>
      <div>
        <span>{title}</span>
        <span className="stat-icon">
          <Icon size={20} />
        </span>
      </div>
      <strong>{value}</strong>
      <small>
        <TrendingUp size={14} />
        {detail}
      </small>
    </section>
  );
}
