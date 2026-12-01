package com.workspan.workspanbackend.controller;

import com.workspan.workspanbackend.dto.MeetingAttendeeOption;
import com.workspan.workspanbackend.dto.ProjectMeetingRequest;
import com.workspan.workspanbackend.dto.ProjectMeetingResponse;
import com.workspan.workspanbackend.service.ProjectMeetingService;
import com.workspan.workspanbackend.service.WorkspaceAccess;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects/{projectId}/meetings")
@Tag(name = "Project meetings", description = "Meetings and attendee scheduling for project teams")
@SecurityRequirement(name = "sessionCookie")
public class ProjectMeetingController {
    private final ProjectMeetingService meetings;
    private final WorkspaceAccess access;

    public ProjectMeetingController(ProjectMeetingService meetings, WorkspaceAccess access) { this.meetings = meetings; this.access = access; }

    @GetMapping @Operation(summary = "List project meetings")
    public List<ProjectMeetingResponse> list(@PathVariable UUID projectId, HttpSession session) {
        UUID organizationId = access.requireProjectPermission(session, projectId, "meeting.view");
        return meetings.list(projectId, organizationId);
    }

    @GetMapping("/attendees") @Operation(summary = "List employees that can be invited")
    public List<MeetingAttendeeOption> attendees(@PathVariable UUID projectId, HttpSession session) {
        UUID organizationId = access.requireProjectPermission(session, projectId, "meeting.manage");
        return meetings.attendees(projectId, organizationId);
    }

    @PostMapping @ResponseStatus(HttpStatus.CREATED) @Operation(summary = "Schedule a meeting")
    public ProjectMeetingResponse create(@PathVariable UUID projectId, @Valid @RequestBody ProjectMeetingRequest request, HttpSession session) {
        UUID organizationId = access.requireProjectPermission(session, projectId, "meeting.manage");
        return meetings.create(projectId, organizationId, access.userId(session), request);
    }

    @DeleteMapping("/{meetingId}") @ResponseStatus(HttpStatus.NO_CONTENT) @Operation(summary = "Cancel a project meeting")
    public void delete(@PathVariable UUID projectId, @PathVariable UUID meetingId, HttpSession session) {
        UUID organizationId = access.requireProjectPermission(session, projectId, "meeting.manage");
        meetings.delete(projectId, meetingId, organizationId);
    }
}
