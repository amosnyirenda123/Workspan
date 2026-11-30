package com.workspan.workspanbackend.service;

import com.workspan.workspanbackend.dto.TaskAttachmentResponse;
import com.workspan.workspanbackend.entity.TaskAttachment;
import com.workspan.workspanbackend.exception.ApiException;
import com.workspan.workspanbackend.exception.BadRequestException;
import com.workspan.workspanbackend.exception.ErrorCode;
import com.workspan.workspanbackend.exception.NotFoundException;
import com.workspan.workspanbackend.exception.ServiceUnavailableException;
import com.workspan.workspanbackend.repository.TaskAttachmentRepository;
import com.workspan.workspanbackend.repository.TaskRepository;
import com.workspan.workspanbackend.repository.UserAccountRepository;
import io.minio.GetObjectArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.RemoveObjectArgs;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.InputStream;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class TaskAttachmentService {
    private static final Map<String, Set<String>> ALLOWED_TYPES = Map.ofEntries(
            Map.entry("pdf", Set.of("application/pdf")),
            Map.entry("txt", Set.of("text/plain")),
            Map.entry("csv", Set.of("text/csv", "application/vnd.ms-excel", "application/csv")),
            Map.entry("png", Set.of("image/png")),
            Map.entry("jpg", Set.of("image/jpeg")),
            Map.entry("jpeg", Set.of("image/jpeg")),
            Map.entry("docx", Set.of("application/vnd.openxmlformats-officedocument.wordprocessingml.document")),
            Map.entry("xlsx", Set.of("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")),
            Map.entry("pptx", Set.of("application/vnd.openxmlformats-officedocument.presentationml.presentation"))
    );

    private final TaskAttachmentRepository attachments;
    private final TaskRepository tasks;
    private final UserAccountRepository users;
    private final MinioClient minio;
    private final TaskActivityService activity;
    private final String bucket;
    private final long maxFileSize;

    public TaskAttachmentService(TaskAttachmentRepository attachments, TaskRepository tasks, UserAccountRepository users, MinioClient minio,
                                 TaskActivityService activity,
                                 @Value("${workspan.attachments.bucket}") String bucket,
                                 @Value("${workspan.attachments.max-file-size-bytes}") long maxFileSize) {
        this.attachments = attachments;
        this.tasks = tasks;
        this.users = users;
        this.minio = minio;
        this.activity = activity;
        this.bucket = bucket;
        this.maxFileSize = maxFileSize;
    }

    public java.util.List<TaskAttachmentResponse> list(UUID taskId, UUID organizationId) {
        if (tasks.findByIdAndProjectSpaceOrganizationId(taskId, organizationId).isEmpty())
            throw new NotFoundException(ErrorCode.TASK_NOT_FOUND);
        return attachments.findAllByTaskIdOrderByCreatedAtDesc(taskId).stream().map(this::response).toList();
    }

    @Transactional
    public TaskAttachmentResponse upload(UUID taskId, UUID organizationId, UUID actorId, MultipartFile file) {
        var task = tasks.findByIdAndProjectSpaceOrganizationId(taskId, organizationId)
                .orElseThrow(() -> new NotFoundException(ErrorCode.TASK_NOT_FOUND));
        String originalName = safeFileName(file.getOriginalFilename());
        String extension = extension(originalName);
        String contentType = file.getContentType() == null ? "" : file.getContentType().split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
        validate(file, originalName, extension, contentType);

        String objectKey = organizationId + "/" + taskId + "/" + UUID.randomUUID();
        try (InputStream input = file.getInputStream()) {
            minio.putObject(PutObjectArgs.builder().bucket(bucket).object(objectKey)
                    .stream(input, file.getSize(), -1).contentType(contentType).build());
        } catch (Exception error) {
            throw new ServiceUnavailableException(ErrorCode.ATTACHMENT_STORAGE_UNAVAILABLE, error);
        }

        try {
            TaskAttachment attachment = new TaskAttachment();
            attachment.setTask(task);
            attachment.setOriginalName(originalName);
            attachment.setObjectKey(objectKey);
            attachment.setContentType(contentType);
            attachment.setSizeBytes(file.getSize());
            attachment.setUploadedByName(users.findByIdAndOrganizationId(actorId, organizationId)
                    .orElseThrow(() -> new NotFoundException(ErrorCode.ACTIVE_MEMBER_NOT_FOUND)).getDisplayName());
            TaskAttachment saved = attachments.saveAndFlush(attachment);
            activity.record(taskId, task.getProject().getId(), actorId, "ATTACHMENT_ADDED", "Added attachment " + originalName);
            return response(saved);
        } catch (RuntimeException error) {
            removeObjectQuietly(objectKey);
            throw error;
        }
    }

    public Download download(UUID taskId, UUID attachmentId, UUID organizationId) {
        TaskAttachment attachment = attachments.findByIdAndTaskIdAndTaskProjectSpaceOrganizationId(attachmentId, taskId, organizationId)
                .orElseThrow(() -> new NotFoundException(ErrorCode.TASK_ATTACHMENT_NOT_FOUND));
        try {
            InputStream stream = minio.getObject(GetObjectArgs.builder().bucket(bucket).object(attachment.getObjectKey()).build());
            return new Download(response(attachment), stream);
        } catch (Exception error) {
            throw new ServiceUnavailableException(ErrorCode.ATTACHMENT_STORAGE_UNAVAILABLE, error);
        }
    }

    @Transactional
    public void delete(UUID taskId, UUID attachmentId, UUID organizationId, UUID actorId) {
        TaskAttachment attachment = attachments.findByIdAndTaskIdAndTaskProjectSpaceOrganizationId(attachmentId, taskId, organizationId)
                .orElseThrow(() -> new NotFoundException(ErrorCode.TASK_ATTACHMENT_NOT_FOUND));
        removeObject(attachment.getObjectKey());
        String name = attachment.getOriginalName();
        UUID projectId = attachment.getTask().getProject().getId();
        attachments.delete(attachment);
        activity.record(taskId, projectId, actorId, "ATTACHMENT_REMOVED", "Removed attachment " + name);
    }

    @Transactional
    public void deleteAllForTask(UUID taskId, UUID organizationId) {
        if (tasks.findByIdAndProjectSpaceOrganizationId(taskId, organizationId).isEmpty()) return;
        for (TaskAttachment attachment : attachments.findAllByTaskIdOrderByCreatedAtDesc(taskId)) {
            removeObject(attachment.getObjectKey());
            attachments.delete(attachment);
        }
    }

    private void validate(MultipartFile file, String originalName, String extension, String contentType) {
        if (file.isEmpty()) throw new BadRequestException(ErrorCode.ATTACHMENT_EMPTY);
        if (file.getSize() > maxFileSize) throw new ApiException(ErrorCode.ATTACHMENT_TOO_LARGE);
        if (originalName.isBlank() || originalName.length() > 255 || originalName.indexOf(0) >= 0)
            throw new BadRequestException(ErrorCode.ATTACHMENT_NAME_INVALID);
        if (!ALLOWED_TYPES.getOrDefault(extension, Set.of()).contains(contentType))
            throw new ApiException(ErrorCode.ATTACHMENT_TYPE_NOT_ALLOWED);
    }

    private String safeFileName(String supplied) {
        if (supplied == null) return "";
        String normalized = supplied.replace('\\', '/');
        return normalized.substring(normalized.lastIndexOf('/') + 1).trim();
    }

    private String extension(String fileName) {
        int dot = fileName.lastIndexOf('.');
        return dot < 0 ? "" : fileName.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    private void removeObject(String objectKey) {
        try { minio.removeObject(RemoveObjectArgs.builder().bucket(bucket).object(objectKey).build()); }
        catch (Exception error) { throw new ServiceUnavailableException(ErrorCode.ATTACHMENT_STORAGE_UNAVAILABLE, error); }
    }

    private void removeObjectQuietly(String objectKey) {
        try { minio.removeObject(RemoveObjectArgs.builder().bucket(bucket).object(objectKey).build()); }
        catch (Exception ignored) { /* The database failure is the primary error; object cleanup can be retried operationally. */ }
    }

    private TaskAttachmentResponse response(TaskAttachment attachment) {
        return new TaskAttachmentResponse(attachment.getId(), attachment.getTask().getId(), attachment.getOriginalName(),
                attachment.getContentType(), attachment.getSizeBytes(), attachment.getUploadedByName(), attachment.getCreatedAt());
    }

    public record Download(TaskAttachmentResponse attachment, InputStream content) {}
}
