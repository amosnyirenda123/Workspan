# Project Management Application

A project management application designed around a common core model that can support multiple project management methodologies such as **Scrum, Kanban, and XP**.

## Core Structure

The application is organized around four main levels:

```text
Organization
    │
    └── Space
          │
          └── Project
                │
                └── Task
```

### Organization

The top-level boundary for users, permissions, and resources.

### Space

A workspace within an organization that groups related projects and resources.

### Project

The main container for planning and executing work.

A project can use one or more project management methodologies.

### Task

The atomic unit of work within a project. Tasks have a shared lifecycle and can be organized differently depending on the enabled methodology.

## Methodologies

The application provides methodology-specific capabilities on top of the common project structure.

```text
Project
 ├── Core
 │    ├── Tasks
 │    ├── Resources
 │    ├── Roles & Permissions
 │    └── Dependencies
 │
 └── Methodologies
      ├── Scrum
      │    └── Iterations, Backlog, Estimation
      │
      ├── Kanban
      │    └── Boards, Columns, WIP, Flow
      │
      └── XP
           └── Iterations, Releases, Pairing
```

Projects can enable multiple methodologies at the same time, allowing combinations such as **Scrumban** or **XP + Kanban**.

## Architecture Principle

The core project model remains independent from individual methodologies.

Methodologies extend the core rather than replacing it, allowing the same Tasks, Projects, Resources, and Permissions to be used across different workflows.

## Main Entities

```text
Organization
 └── Space
      └── Project
           ├── Tasks
           ├── Resources
           ├── Dependencies
           └── Enabled Methodologies
                ├── Scrum
                ├── Kanban
                └── XP
```

The goal is to provide a flexible project management system where different methodologies can coexist without changing the underlying project structure.

## Current implementation scope

The current application supports organization and employee accounts, scoped roles and permissions, spaces, projects, tasks, resource pools and allocations, Gantt scheduling, workload analysis, and workspace analytics. Task views include a list, Kanban board, and sprint-based Scrum planning. Scrum sprints have a goal, planned dates, a lifecycle state, and explicit task membership.

XP planning, releases, pair programming, and combining multiple project methods are not implemented yet; the methodology diagram above describes possible product direction, not available functionality.

## Deployment configuration

Local Docker Compose keeps Hibernate schema updates enabled for developer setup. For production, activate the prod Spring profile. It switches Hibernate to schema validation, requires the database schema to be provisioned before startup, enables secure HTTP-only session cookies, and suppresses framework error details. A versioned database migration pipeline should be added before production rollout.

## Task attachments

Task files are stored in MinIO, while Workspan stores only their metadata in MySQL. Start the local stack with `docker compose up --build`; MinIO's S3 API is exposed on `http://localhost:9000` and its console on `http://localhost:9001`. Compose uses a digest-pinned, source-built MinIO image (`RELEASE.2025-10-15T17-29-55Z`) so local setup does not depend on the withdrawn upstream prebuilt image. The persistent `workspan_minio_data` volume keeps uploads across container restarts. Local console credentials default to `workspan_minio` / `workspan_minio_local_password`; override `MINIO_ROOT_USER` and `MINIO_ROOT_PASSWORD` through the environment for shared deployments. The default per-file limit is 20 MiB (`WORKSPAN_ATTACHMENT_MAX_SIZE`), and the request limit is configurable through `WORKSPAN_ATTACHMENT_MAX_REQUEST_SIZE`.

Users with task view access can list and download files. Uploading and removing attachments requires the scoped `task.attachment.manage` permission, which also requires `task.view`. The initial allowlist is PDF, TXT, CSV, PNG/JPEG, DOCX, XLSX, and PPTX. Downloads pass through the authenticated backend; MinIO credentials and public object URLs are not exposed to the browser.

### Task history, extension requests, and saved filters

Task history records the actor, field, and before/after values for changes made through the task API. People who can view a task can request a later end date with a reason; a user with `task.edit` can approve or reject the request. Approval extends the planned task and project end dates. Task list filters can be saved per signed-in user and browser.

### Project coordination and deadline reminders

Project meetings are available to users with `meeting.view` or `meeting.manage`. Meeting managers can invite employees assigned to the project; the backend blocks overlapping invitations and includes meeting time in employee capacity calculations. Invite and cancellation emails use the configured SMTP settings. Deadline reminders appear in the signed-in user's reminder center and are sent by email to assigned employees. Configure the lead time (0–30 days), schedule, and time zone with `WORKSPAN_REMINDERS_LEAD_DAYS`, `WORKSPAN_REMINDERS_CRON`, and `WORKSPAN_REMINDERS_ZONE` in `.env`.

Projects can be shared with additional Workspan spaces. The project's original space remains the pilot; users in partner spaces receive the project's corresponding permissions from their space roles. This uses spaces as department/team boundaries because the current data model does not define a separate department entity.

## Workload estimates and calendars

Tasks can include an effort estimate in hours in addition to story points. Workload analysis distributes that total effort among the task's assigned employees in proportion to their allocation percentages, then spreads each person's share across available days in the task's forecast period. It reports employee load and capacity in hours; equipment continues to use units. Estimates for started tasks are reduced by task progress. Tasks without an hour estimate remain visible as unestimated assignments and do not add invented load to the heatmap.

The default employee calendar is Monday through Friday, eight hours per day. From a space workload view, users with `workload.manage` can open **Gérer le calendrier** to add or update space-wide holidays or employee-specific availability for a date. Set available hours to `0` for a holiday or day off; personal entries override the space calendar for that employee. These dates affect workload analysis, reassignment checks, and leveling proposals.
