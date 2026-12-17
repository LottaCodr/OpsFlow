<?php

namespace Database\Seeders;

use App\Models\ActivityLog;
use App\Models\Approval;
use App\Models\Comment;
use App\Models\Invitation;
use App\Models\Membership;
use App\Models\Notification;
use App\Models\Organization;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $people = [['Alex Morgan', 'alex@opsflow.demo', 'owner'], ['Maya Chen', 'maya@opsflow.demo', 'admin'], ['James Wilson', 'james@opsflow.demo', 'member'], ['Sofia Patel', 'sofia@opsflow.demo', 'member'], ['Daniel Kim', 'daniel@opsflow.demo', 'viewer'], ['Olivia Reed', 'olivia@opsflow.demo', 'member']];
        $users = collect($people)->map(fn ($p) => User::firstOrCreate(['email' => $p[1]], ['name' => $p[0], 'password' => Hash::make('demo-password'), 'email_verified_at' => now()]));
        $org = Organization::firstOrCreate(['slug' => 'acme-studio'], ['name' => 'Acme Studio', 'plan' => 'Pro']);
        foreach ($users as $i => $user) {
            Membership::firstOrCreate(['organization_id' => $org->id, 'user_id' => $user->id], ['role' => $people[$i][2]]);
        }
        $other = Organization::firstOrCreate(['slug' => 'northstar-demo'], ['name' => 'Northstar Labs', 'plan' => 'Pro']);
        Membership::firstOrCreate(['organization_id' => $other->id, 'user_id' => $users[0]->id], ['role' => 'owner']);
        if (! Project::where('organization_id', $other->id)->exists()) {
            Project::create(['organization_id' => $other->id, 'owner_id' => $users[0]->id, 'name' => 'Northstar planning', 'description' => 'A separate workspace for demonstrating tenant isolation.', 'color' => '#159e88', 'status' => 'active', 'due_date' => now()->addDays(21)]);
        }
        $projects = [
            ['Website redesign', 'A fresh, accessible experience for our next chapter.', 'active', '#7765f3', 1, 12],
            ['Mobile app launch', 'Ship our first mobile experience to iOS and Android.', 'active', '#4389f5', 2, 20],
            ['Q4 marketing campaign', 'Turn our biggest ideas into measurable growth.', 'on_hold', '#f0a43b', 3, 8],
            ['Customer onboarding', 'Make every customer’s first week feel effortless.', 'active', '#17a58a', 5, 15],
            ['Design system', 'One shared language for every product surface.', 'completed', '#e16ba3', 1, -3],
            ['Internal operations', 'Simplify how we plan, work, and make decisions.', 'active', '#8992a3', 0, 25],
        ];
        $projectModels = [];
        foreach ($projects as $i => $p) {
            $projectModels[] = Project::firstOrCreate(['organization_id' => $org->id, 'name' => $p[0]], ['description' => $p[1], 'status' => $p[2], 'color' => $p[3], 'owner_id' => $users[$p[4]]->id, 'due_date' => now()->addDays($p[5])]);
        }
        $tasks = [
            [0, 'Audit existing website', 'Review usability, accessibility, and content gaps.', 'done', 'high', 1, -4], [0, 'Create homepage wireframes', 'Explore three directions for the new homepage.', 'done', 'high', 1, -3], [0, 'Build responsive components', 'Implement reusable layout components.', 'in_progress', 'high', 2, 2], [0, 'Review mobile navigation', 'Check usability across mobile breakpoints.', 'in_review', 'medium', 3, 3], [0, 'Write launch copy', 'Draft clear copy for our key landing pages.', 'todo', 'medium', 5, 5], [0, 'QA accessibility', 'Test keyboard navigation and screen readers.', 'blocked', 'urgent', 2, 4],
            [1, 'Finalize product requirements', 'Align engineering and design on launch scope.', 'done', 'high', 0, -2], [1, 'Implement authentication flow', 'Build sign in, sign up, and recovery.', 'in_progress', 'urgent', 2, 1], [1, 'Set up app store assets', 'Prepare screenshots and store descriptions.', 'todo', 'medium', 3, 6], [1, 'Run beta feedback session', 'Collect structured feedback from early users.', 'in_review', 'high', 5, 3], [1, 'Configure analytics events', 'Define and validate core event tracking.', 'done', 'medium', 2, -1],
            [2, 'Research campaign audience', 'Gather insights from our most engaged customers.', 'done', 'medium', 3, -5], [2, 'Plan launch channels', 'Prioritize channels and owners.', 'in_progress', 'high', 5, 4], [2, 'Draft social content', 'Prepare a two-week content calendar.', 'todo', 'medium', 3, 7], [2, 'Get campaign approval', 'Route the creative direction for sign-off.', 'blocked', 'high', 0, 2],
            [3, 'Map onboarding journey', 'Identify friction and high-value moments.', 'done', 'medium', 5, -3], [3, 'Create welcome email series', 'Write a helpful sequence for new customers.', 'in_progress', 'medium', 3, 3], [3, 'Publish onboarding guide', 'Document the first five steps for new teams.', 'todo', 'low', 1, 8], [3, 'Review success metrics', 'Define activation and time-to-value metrics.', 'in_review', 'medium', 0, 2],
            [4, 'Define color tokens', 'Document accessible color foundations.', 'done', 'medium', 1, -6], [4, 'Build button components', 'Create consistent interactive patterns.', 'done', 'medium', 1, -4], [4, 'Publish component documentation', 'Document usage and accessibility guidance.', 'done', 'low', 3, -2],
            [5, 'Document team rituals', 'Capture how our team plans and reviews work.', 'done', 'low', 0, -1], [5, 'Review workflow automation', 'Identify repetitive work worth automating.', 'todo', 'medium', 2, 9], [5, 'Prepare quarterly planning', 'Gather goals and capacity for next quarter.', 'in_progress', 'high', 0, 6],
        ];
        foreach ($tasks as $i => $t) {
            $day = $i % 7;
            $created = now()->subDays($day)->setTime(9, 15);
            $updated = $t[3] === 'done' ? now()->subDays(max(0, $day - 1))->setTime(14, 30) : $created;
            $task = Task::firstOrCreate(['organization_id' => $org->id, 'title' => $t[1]], ['project_id' => $projectModels[$t[0]]->id, 'description' => $t[2], 'status' => $t[3], 'priority' => $t[4], 'assignee_id' => $users[$t[5]]->id, 'due_date' => now()->addDays($t[6]), 'created_at' => $created, 'updated_at' => $updated]);
            if ($i === 2 && ! $task->comments()->exists()) {
                Comment::create(['organization_id' => $org->id, 'task_id' => $task->id, 'user_id' => $users[1]->id, 'body' => 'The latest direction looks great. Please share a preview before the review.']);
            }
        }
        $approvals = [['Homepage creative direction', 'Approve the visual direction for the redesigned homepage.', 0, 1, 'pending'], ['Launch campaign budget', 'Approval requested for the Q4 media spend.', 2, 3, 'pending'], ['Mobile beta rollout', 'Permission to expand the beta to our next 100 customers.', 1, 2, 'pending'], ['Design system foundations', 'Approve the initial tokens and component standards.', 4, 1, 'approved'], ['Onboarding content plan', 'A clearer structure for first-week guidance.', 3, 5, 'rejected']];
        foreach ($approvals as $i => $a) {
            Approval::firstOrCreate(['organization_id' => $org->id, 'title' => $a[0]], ['description' => $a[1], 'project_id' => $projectModels[$a[2]]->id, 'requester_id' => $users[$a[3]]->id, 'status' => $a[4], 'reviewer_id' => $a[4] === 'pending' ? null : $users[0]->id, 'decided_at' => $a[4] === 'pending' ? null : now()->subDays($i), 'created_at' => now()->subHours($i * 5 + 1), 'updated_at' => now()->subHours($i * 5 + 1)]);
        }
        $activity = [['task.status_changed', 2, 'Build responsive components', 'Task'], ['approval.requested', 1, 'Homepage creative direction', 'Approval'], ['project.created', 0, 'Website redesign', 'Project'], ['comment.created', 3, 'Review mobile navigation', 'Task'], ['task.status_changed', 5, 'Publish component documentation', 'Task'], ['member.joined', 4, 'Daniel Kim', 'User']];
        if (! ActivityLog::where('organization_id', $org->id)->exists()) {
            foreach ($activity as $i => $a) {
                ActivityLog::create(['organization_id' => $org->id, 'user_id' => $users[$a[1]]->id, 'action' => $a[0], 'subject_type' => $a[3], 'metadata' => ['title' => $a[2], 'from' => 'todo', 'to' => 'in_progress'], 'created_at' => now()->subHours($i * 3 + 1), 'updated_at' => now()->subHours($i * 3 + 1)]);
            }
        }
        if (! Notification::where('organization_id', $org->id)->where('user_id', $users[0]->id)->exists()) {
            foreach ([['An approval needs your review', 'Homepage creative direction'], ['Your team is growing', 'Daniel Kim joined Acme Studio.'], ['Project milestone reached', 'Design system is now complete.']] as $i => $n) {
                Notification::create(['organization_id' => $org->id, 'user_id' => $users[0]->id, 'title' => $n[0], 'body' => $n[1], 'created_at' => now()->subHours($i + 1), 'updated_at' => now()->subHours($i + 1)]);
            }
        }
        if (! Invitation::where('organization_id', $org->id)->where('email', 'taylor@opsflow.demo')->exists()) {
            Invitation::create(['organization_id' => $org->id, 'invited_by' => $users[0]->id, 'email' => 'taylor@opsflow.demo', 'role' => 'member', 'token_hash' => hash('sha256', Str::random(64)), 'expires_at' => now()->addDays(7)]);
        }
    }
}
