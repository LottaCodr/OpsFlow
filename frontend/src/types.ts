export type Role = "owner" | "admin" | "member" | "viewer";
export interface User {
  id: number;
  name: string;
  email: string;
  organizations?: Organization[];
}
export interface Organization {
  id: number;
  name: string;
  slug: string;
  plan: string;
  role?: Role;
  pivot?: { role: Role };
}
export interface Project {
  id: number;
  name: string;
  description?: string;
  status: "active" | "on_hold" | "completed" | "archived";
  color: string;
  due_date?: string;
  owner?: User;
  tasks_count?: number;
  completed_tasks_count?: number;
}
export type TaskStatus =
  "todo" | "in_progress" | "in_review" | "done" | "blocked";
export interface Task {
  id: number;
  title: string;
  description?: string;
  project_id: number;
  project?: Project;
  assignee_id?: number | null;
  assignee?: User;
  status: TaskStatus;
  priority: "low" | "medium" | "high" | "urgent";
  due_date?: string;
  comments?: Comment[];
  created_at: string;
  updated_at: string;
}
export interface Approval {
  id: number;
  title: string;
  description?: string;
  status: "pending" | "approved" | "rejected";
  project?: Project;
  requester?: User;
  reviewer?: User;
  decision_note?: string;
  created_at: string;
}
export interface Member {
  id: number;
  role: Role;
  user: User;
}
export interface Invitation {
  id: number;
  email: string;
  role: Role;
  expires_at: string;
  accepted_at?: string;
}
export interface Activity {
  id: number;
  action: string;
  metadata?: Record<string, string>;
  user?: User;
  created_at: string;
  subject_type?: string;
}
export interface Notification {
  id: number;
  title: string;
  body?: string;
  read_at?: string;
  created_at: string;
}
export interface Comment {
  id: number;
  body: string;
  user?: User;
  created_at: string;
}
export interface Dashboard {
  stats: {
    projects: number;
    completed: number;
    pending: number;
    members: number;
    total_tasks: number;
  };
  projects: Project[];
  tasks: Task[];
  approvals: Approval[];
  activity: Activity[];
  chart: { name: string; date: string; created: number; completed: number }[];
}
