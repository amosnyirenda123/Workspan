package com.workspan.workspanbackend.controller;

import com.workspan.workspanbackend.dto.DeadlineReminderResponse;
import com.workspan.workspanbackend.service.DeadlineReminderService;
import com.workspan.workspanbackend.service.WorkspaceAccess;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpSession;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/reminders")
@Tag(name = "Reminders", description = "In-app and email task deadline reminders")
@SecurityRequirement(name = "sessionCookie")
public class DeadlineReminderController {
    private final DeadlineReminderService reminders;
    private final WorkspaceAccess access;
    public DeadlineReminderController(DeadlineReminderService reminders, WorkspaceAccess access) { this.reminders = reminders; this.access = access; }
    @GetMapping @Operation(summary = "List my deadline reminders")
    public List<DeadlineReminderResponse> list(HttpSession session) { return reminders.list(access.userId(session)); }
    @PatchMapping("/{id}/read") @Operation(summary = "Mark a reminder as read")
    public DeadlineReminderResponse read(@PathVariable UUID id, HttpSession session) { return reminders.markRead(access.userId(session), id); }
}
