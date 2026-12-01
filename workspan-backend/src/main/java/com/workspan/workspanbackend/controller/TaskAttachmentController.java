package com.workspan.workspanbackend.controller;

import com.workspan.workspanbackend.dto.TaskAttachmentResponse;
import com.workspan.workspanbackend.service.TaskAttachmentService;
import com.workspan.workspanbackend.service.TaskService;
import com.workspan.workspanbackend.service.WorkspaceAccess;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/tasks/{taskId}/attachments")
@Tag(name = "Task attachments", description = "Private files attached to tasks")
@SecurityRequirement(name = "sessionCookie")
public class TaskAttachmentController {
    private static final List<String> TASK_READ_PERMISSIONS = List.of(
            "task.view", "task.view.kanban", "task.view.scrum", "task.attachment.manage");

    private final TaskAttachmentService attachments;
    private final TaskService tasks;
    private final WorkspaceAccess access;

    public TaskAttachmentController(TaskAttachmentService attachments, TaskService tasks, WorkspaceAccess access) {
        this.attachments = attachments;
        this.tasks = tasks;
        this.access = access;
    }

    @GetMapping
    @Operation(summary = "List attachments on a task")
    public List<TaskAttachmentResponse> list(@PathVariable UUID taskId, HttpSession session) {
        UUID organizationId = access.organizationId(session);
        var task = tasks.findById(taskId, organizationId);
        access.requireProjectAnyPermission(session, task.projectId(), TASK_READ_PERMISSIONS);
        return attachments.list(taskId, organizationId);
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload a file to a task")
    public TaskAttachmentResponse upload(@PathVariable UUID taskId, @RequestParam("file") MultipartFile file, HttpSession session) {
        UUID organizationId = access.organizationId(session);
        var task = tasks.findById(taskId, organizationId);
        access.requireProjectPermission(session, task.projectId(), "task.attachment.manage");
        return attachments.upload(taskId, organizationId, access.userId(session), file);
    }

    @GetMapping("/{attachmentId}/content")
    @Operation(summary = "Download a task attachment")
    public ResponseEntity<StreamingResponseBody> download(@PathVariable UUID taskId, @PathVariable UUID attachmentId, HttpSession session) {
        UUID organizationId = access.organizationId(session);
        var task = tasks.findById(taskId, organizationId);
        access.requireProjectAnyPermission(session, task.projectId(), TASK_READ_PERMISSIONS);
        var download = attachments.download(taskId, attachmentId, organizationId);
        var metadata = download.attachment();
        StreamingResponseBody body = output -> {
            try (var input = download.content()) { input.transferTo(output); }
        };
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(metadata.contentType()))
                .contentLength(metadata.sizeBytes())
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(metadata.originalName(), StandardCharsets.UTF_8).build().toString())
                .cacheControl(CacheControl.noStore())
                .body(body);
    }

    @DeleteMapping("/{attachmentId}")
    @org.springframework.web.bind.annotation.ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Remove a task attachment")
    public void delete(@PathVariable UUID taskId, @PathVariable UUID attachmentId, HttpSession session) {
        UUID organizationId = access.organizationId(session);
        var task = tasks.findById(taskId, organizationId);
        access.requireProjectPermission(session, task.projectId(), "task.attachment.manage");
        attachments.delete(taskId, attachmentId, organizationId, access.userId(session));
    }
}
