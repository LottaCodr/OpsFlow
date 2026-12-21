<?php

use App\Models\Approval;
use App\Models\Invitation;
use App\Models\Membership;
use App\Models\Organization;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;

function fixture(): array
{
    $owner = User::create(['name' => 'Owner', 'email' => 'owner@example.test', 'password' => Hash::make('password123')]);
    $member = User::create(['name' => 'Member', 'email' => 'member@example.test', 'password' => Hash::make('password123')]);
    $viewer = User::create(['name' => 'Viewer', 'email' => 'viewer@example.test', 'password' => Hash::make('password123')]);
    $outsider = User::create(['name' => 'Outsider', 'email' => 'outsider@example.test', 'password' => Hash::make('password123')]);
    $organization = Organization::create(['name' => 'One', 'slug' => 'one']);
    $other = Organization::create(['name' => 'Two', 'slug' => 'two']);
    foreach ([[$owner, 'owner'], [$member, 'member'], [$viewer, 'viewer']] as [$u,$role]) {
        Membership::create(['organization_id' => $organization->id, 'user_id' => $u->id, 'role' => $role]);
    }
    Membership::create(['organization_id' => $other->id, 'user_id' => $outsider->id, 'role' => 'owner']);
    $project = Project::create(['organization_id' => $organization->id, 'owner_id' => $owner->id, 'name' => 'Project', 'status' => 'active', 'color' => '#7765f3']);
    $foreign = Project::create(['organization_id' => $other->id, 'owner_id' => $outsider->id, 'name' => 'Foreign', 'status' => 'active']);

    return compact('owner', 'member', 'viewer', 'outsider', 'organization', 'other', 'project', 'foreign');
}

it('requires authentication', function () {
    $this->getJson('/api/v1/organizations')->assertUnauthorized();
});
it('registers an owner and workspace together', function () {
    $this->postJson('/api/v1/auth/register', ['name' => 'New User', 'email' => 'new@example.test', 'password' => 'password123', 'password_confirmation' => 'password123', 'organization' => 'New Workspace'])->assertCreated()->assertJsonPath('data.name', 'New User');
    $this->assertDatabaseHas('memberships', ['role' => 'owner']);
    $this->assertDatabaseHas('organizations', ['name' => 'New Workspace']);
});
it('rejects access to another workspace', function () {
    extract(fixture());
    Sanctum::actingAs($outsider);
    $this->getJson('/api/v1/organizations/'.$organization->id.'/projects')->assertNotFound();
});
it('does not expose another tenant project even when using an authorized tenant URL', function () {
    extract(fixture());
    Sanctum::actingAs($owner);
    $this->getJson('/api/v1/organizations/'.$organization->id.'/projects/'.$foreign->id)->assertNotFound();
});
it('lets a member create a task but not a project', function () {
    extract(fixture());
    Sanctum::actingAs($member);
    $this->postJson('/api/v1/organizations/'.$organization->id.'/projects', ['name' => 'Denied', 'status' => 'active'])->assertForbidden();
    $this->postJson('/api/v1/organizations/'.$organization->id.'/tasks', ['title' => 'New task', 'project_id' => $project->id, 'status' => 'todo', 'priority' => 'medium'])->assertCreated()->assertJsonPath('data.title', 'New task');
});
it('rejects cross-tenant project and assignee references', function () {
    extract(fixture());
    Sanctum::actingAs($owner);
    $this->postJson('/api/v1/organizations/'.$organization->id.'/tasks', ['title' => 'Bad', 'project_id' => $foreign->id, 'status' => 'todo', 'priority' => 'medium'])->assertUnprocessable()->assertJsonValidationErrors('project_id');
    $this->postJson('/api/v1/organizations/'.$organization->id.'/tasks', ['title' => 'Bad', 'project_id' => $project->id, 'status' => 'todo', 'priority' => 'medium', 'assignee_id' => $outsider->id])->assertUnprocessable()->assertJsonValidationErrors('assignee_id');
});
it('enforces task status transitions', function () {
    extract(fixture());
    Sanctum::actingAs($owner);
    $task = Task::create(['organization_id' => $organization->id, 'project_id' => $project->id, 'title' => 'Task', 'status' => 'todo', 'priority' => 'medium']);
    $this->patchJson('/api/v1/organizations/'.$organization->id.'/tasks/'.$task->id, ['status' => 'done'])->assertUnprocessable()->assertJsonValidationErrors('status');
    $this->patchJson('/api/v1/organizations/'.$organization->id.'/tasks/'.$task->id, ['status' => 'in_progress'])->assertOk()->assertJsonPath('data.status', 'in_progress');
});
it('prevents viewers from writing', function () {
    extract(fixture());
    Sanctum::actingAs($viewer);
    $this->postJson('/api/v1/organizations/'.$organization->id.'/tasks', ['title' => 'Bad', 'project_id' => $project->id, 'status' => 'todo', 'priority' => 'medium'])->assertForbidden();
});
it('prevents self approval and duplicate decisions', function () {
    extract(fixture());
    Sanctum::actingAs($owner);
    $approval = Approval::create(['organization_id' => $organization->id, 'project_id' => $project->id, 'requester_id' => $member->id, 'title' => 'Approval', 'status' => 'pending']);
    $this->postJson('/api/v1/organizations/'.$organization->id.'/approvals/'.$approval->id.'/decision', ['status' => 'approved'])->assertOk();
    $this->postJson('/api/v1/organizations/'.$organization->id.'/approvals/'.$approval->id.'/decision', ['status' => 'approved'])->assertUnprocessable();
    $own = Approval::create(['organization_id' => $organization->id, 'project_id' => $project->id, 'requester_id' => $owner->id, 'title' => 'Own', 'status' => 'pending']);
    $this->postJson('/api/v1/organizations/'.$organization->id.'/approvals/'.$own->id.'/decision', ['status' => 'approved'])->assertUnprocessable();
});
it('issues hashed invitations and accepts only for the invited email', function () {
    extract(fixture());
    Sanctum::actingAs($owner);
    $response = $this->postJson('/api/v1/organizations/'.$organization->id.'/invitations', ['email' => 'new@example.test', 'role' => 'member'])->assertCreated();
    $token = $response->json('token');
    $this->assertDatabaseMissing('invitations', ['token_hash' => $token]);
    Sanctum::actingAs($outsider);
    $this->postJson('/api/v1/invitations/accept', ['token' => $token])->assertUnprocessable();
    $new = User::create(['name' => 'New', 'email' => 'new@example.test', 'password' => Hash::make('password123')]);
    Sanctum::actingAs($new);
    $this->postJson('/api/v1/invitations/accept', ['token' => $token])->assertOk();
    $this->assertDatabaseHas('memberships', ['organization_id' => $organization->id, 'user_id' => $new->id, 'role' => 'member']);
});
it('scopes notifications to the current user', function () {
    extract(fixture());
    Sanctum::actingAs($owner);
    $this->postJson('/api/v1/organizations/'.$organization->id.'/tasks', ['title' => 'Assigned', 'project_id' => $project->id, 'status' => 'todo', 'priority' => 'medium', 'assignee_id' => $member->id])->assertCreated();
    $this->getJson('/api/v1/organizations/'.$organization->id.'/notifications')->assertJsonCount(0, 'data');
    Sanctum::actingAs($member);
    $this->getJson('/api/v1/organizations/'.$organization->id.'/notifications')->assertJsonCount(1, 'data');
});
it('exports tasks as CSV', function () {
    extract(fixture());
    Sanctum::actingAs($owner);
    $this->get('/api/v1/organizations/'.$organization->id.'/export/tasks')->assertOk()->assertHeader('content-type','text/csv; charset=UTF-8');
});
it('paginates list endpoints with a data and meta envelope', function () {
    extract(fixture());
    Sanctum::actingAs($owner);
    foreach (range(1, 3) as $i) {
        Task::create(['organization_id' => $organization->id, 'project_id' => $project->id, 'title' => 'Paginated '.$i, 'status' => 'todo', 'priority' => 'medium']);
    }
    $this->getJson('/api/v1/organizations/'.$organization->id.'/tasks?per_page=2')->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('meta.total', 3)
        ->assertJsonPath('meta.per_page', 2)
        ->assertJsonPath('meta.last_page', 2)
        ->assertJsonPath('meta.current_page', 1);
    $this->getJson('/api/v1/organizations/'.$organization->id.'/tasks?per_page=2&page=2')->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('meta.current_page', 2);
    $this->getJson('/api/v1/organizations/'.$organization->id.'/projects?per_page=1')->assertOk()
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('meta.per_page', 1);
});
it('searches task titles and descriptions', function () {
    extract(fixture());
    Sanctum::actingAs($owner);
    Task::create(['organization_id' => $organization->id, 'project_id' => $project->id, 'title' => 'Alpha', 'description' => 'Unrelated detail', 'status' => 'todo', 'priority' => 'medium']);
    Task::create(['organization_id' => $organization->id, 'project_id' => $project->id, 'title' => 'Beta', 'description' => 'Contains zucchini in the body', 'status' => 'todo', 'priority' => 'medium']);
    $this->getJson('/api/v1/organizations/'.$organization->id.'/tasks?search=zucchini')->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.title', 'Beta');
    $this->getJson('/api/v1/organizations/'.$organization->id.'/tasks?search=alpha')->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.title', 'Alpha');
});
it('lets authors edit their comments and owners delete any comment', function () {
    extract(fixture());
    Sanctum::actingAs($member);
    $task = Task::create(['organization_id' => $organization->id, 'project_id' => $project->id, 'title' => 'Discuss', 'status' => 'todo', 'priority' => 'medium']);
    $id = $this->postJson('/api/v1/organizations/'.$organization->id.'/tasks/'.$task->id.'/comments', ['body' => 'First draft'])->assertCreated()->json('data.id');
    $this->patchJson('/api/v1/organizations/'.$organization->id.'/tasks/'.$task->id.'/comments/'.$id, ['body' => 'Edited draft'])->assertOk()->assertJsonPath('data.body', 'Edited draft');
    Sanctum::actingAs($owner);
    $this->patchJson('/api/v1/organizations/'.$organization->id.'/tasks/'.$task->id.'/comments/'.$id, ['body' => 'Not mine'])->assertForbidden();
    Sanctum::actingAs($viewer);
    $this->patchJson('/api/v1/organizations/'.$organization->id.'/tasks/'.$task->id.'/comments/'.$id, ['body' => 'Viewer edit'])->assertForbidden();
    $this->deleteJson('/api/v1/organizations/'.$organization->id.'/tasks/'.$task->id.'/comments/'.$id)->assertForbidden();
    Sanctum::actingAs($owner);
    $this->deleteJson('/api/v1/organizations/'.$organization->id.'/tasks/'.$task->id.'/comments/'.$id)->assertOk();
    $this->assertDatabaseMissing('comments', ['id' => $id]);
});
it('rotates invitation tokens on resend and hides expired invitations', function () {
    extract(fixture());
    Sanctum::actingAs($owner);
    $invitationId = $this->postJson('/api/v1/organizations/'.$organization->id.'/invitations', ['email' => 'new@example.test', 'role' => 'member'])->assertCreated()->json('data.id');
    Invitation::whereKey($invitationId)->update(['expires_at' => now()->subDay()]);
    $this->getJson('/api/v1/organizations/'.$organization->id.'/invitations')->assertOk()->assertJsonCount(0, 'data');
    $resend = $this->postJson('/api/v1/organizations/'.$organization->id.'/invitations/'.$invitationId.'/resend')->assertOk();
    $token = $resend->json('token');
    $this->assertSame(64, strlen($token));
    $invitation = Invitation::find($invitationId);
    $this->assertSame(hash('sha256', $token), $invitation->token_hash);
    $this->assertTrue($invitation->expires_at->isFuture());
    $this->getJson('/api/v1/organizations/'.$organization->id.'/invitations')->assertOk()->assertJsonCount(1, 'data');
});
it('filters and paginates the activity log', function () {
    extract(fixture());
    Sanctum::actingAs($owner);
    $this->postJson('/api/v1/organizations/'.$organization->id.'/projects', ['name' => 'Acted', 'status' => 'active'])->assertCreated();
    $this->getJson('/api/v1/organizations/'.$organization->id.'/activity?action=project')->assertOk()->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/organizations/'.$organization->id.'/activity?action=nonexistent')->assertOk()->assertJsonCount(0, 'data');
    $this->getJson('/api/v1/organizations/'.$organization->id.'/activity?user_id='.$owner->id)->assertOk()->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/organizations/'.$organization->id.'/activity?user_id='.$member->id)->assertOk()->assertJsonCount(0, 'data');
    $this->getJson('/api/v1/organizations/'.$organization->id.'/activity?from='.now()->addDay()->toDateString())->assertOk()->assertJsonCount(0, 'data');
    $this->getJson('/api/v1/organizations/'.$organization->id.'/activity?per_page=1')->assertOk()->assertJsonPath('meta.total', 1);
});
it('counts and deletes only the current user notifications', function () {
    extract(fixture());
    Sanctum::actingAs($owner);
    $this->postJson('/api/v1/organizations/'.$organization->id.'/tasks', ['title' => 'Assigned', 'project_id' => $project->id, 'status' => 'todo', 'priority' => 'medium', 'assignee_id' => $member->id])->assertCreated();
    Sanctum::actingAs($member);
    $this->getJson('/api/v1/organizations/'.$organization->id.'/notifications/unread-count')->assertOk()->assertJsonPath('data.count', 1);
    $id = $this->getJson('/api/v1/organizations/'.$organization->id.'/notifications')->assertOk()->json('data.0.id');
    Sanctum::actingAs($owner);
    $ownerDelete = $this->deleteJson('/api/v1/organizations/'.$organization->id.'/notifications/'.$id);
    dump(['owner_delete_status' => $ownerDelete->status(), 'body' => mb_substr($ownerDelete->content(), 0, 4000)]);
    $ownerDelete->assertNotFound();
    Sanctum::actingAs($member);
    $this->deleteJson('/api/v1/organizations/'.$organization->id.'/notifications/'.$id)->assertOk();
    $this->assertDatabaseMissing('notifications', ['id' => $id]);
    $this->getJson('/api/v1/organizations/'.$organization->id.'/notifications/unread-count')->assertJsonPath('data.count', 0);
});
it('computes dashboard stats with SQL aggregates', function () {
    extract(fixture());
    Sanctum::actingAs($owner);
    Task::create(['organization_id' => $organization->id, 'project_id' => $project->id, 'title' => 'Done task', 'status' => 'done', 'priority' => 'medium']);
    Task::create(['organization_id' => $organization->id, 'project_id' => $project->id, 'title' => 'Open task', 'status' => 'todo', 'priority' => 'medium']);
    $this->getJson('/api/v1/organizations/'.$organization->id.'/dashboard')->assertOk()
        ->assertJsonPath('data.stats.total_tasks', 2)
        ->assertJsonPath('data.stats.completed', 1)
        ->assertJsonPath('data.stats.projects', 1)
        ->assertJsonPath('data.stats.members', 3)
        ->assertJsonCount(7, 'data.chart')
        ->assertJsonCount(1, 'data.tasks');
});
