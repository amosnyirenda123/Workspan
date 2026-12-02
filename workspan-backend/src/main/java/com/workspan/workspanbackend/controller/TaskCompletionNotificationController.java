package com.workspan.workspanbackend.controller;

import com.workspan.workspanbackend.dto.TaskCompletionNotificationResponse;
import com.workspan.workspanbackend.service.TaskCompletionNotificationService;
import com.workspan.workspanbackend.service.WorkspaceAccess;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpSession;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/task-completion-notifications")
@Tag(name = "Notifications", description = "Task completion notifications for project managers")
@SecurityRequirement(name = "sessionCookie")
public class TaskCompletionNotificationController {
    private final TaskCompletionNotificationService notifications;
    private final WorkspaceAccess access;

    public TaskCompletionNotificationController(TaskCompletionNotificationService notifications, WorkspaceAccess access) {
        this.notifications = notifications;
        this.access = access;
    }

    @GetMapping
    @Operation(summary = "List my project task completion notifications")
    public List<TaskCompletionNotificationResponse> list(HttpSession session) {
        return notifications.list(access.userId(session));
    }

    @PatchMapping("/{id}/read")
    @Operation(summary = "Mark a task completion notification as read")
    public TaskCompletionNotificationResponse read(@PathVariable UUID id, HttpSession session) {
        return notifications.markRead(access.userId(session), id);
    }
}
