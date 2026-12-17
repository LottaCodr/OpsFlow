<?php

use App\Models\Approval;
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
