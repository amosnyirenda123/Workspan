package com.workspan.workspanbackend.service;

import com.workspan.workspanbackend.dto.TaskDurationRequestCreate;
import com.workspan.workspanbackend.dto.TaskDurationRequestResponse;
import com.workspan.workspanbackend.dto.TaskDurationRequestReview;
import com.workspan.workspanbackend.entity.TaskDurationRequest;
import com.workspan.workspanbackend.entity.TaskDurationRequestStatus;
import com.workspan.workspanbackend.exception.BadRequestException;
import com.workspan.workspanbackend.exception.ConflictException;
import com.workspan.workspanbackend.exception.ErrorCode;
import com.workspan.workspanbackend.exception.NotFoundException;
import com.workspan.workspanbackend.repository.TaskDurationRequestRepository;
import com.workspan.workspanbackend.repository.TaskRepository;
import com.workspan.workspanbackend.repository.UserAccountRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class TaskDurationRequestService {
    private final TaskDurationRequestRepository requests;
    private final TaskRepository tasks;
    private final UserAccountRepository users;
    private final TaskActivityService activity;

    public TaskDurationRequestService(TaskDurationRequestRepository requests, TaskRepository tasks,
                                      UserAccountRepository users, TaskActivityService activity) {
        this.requests = requests;
        this.tasks = tasks;
        this.users = users;
        this.activity = activity;
    }

    public List<TaskDurationRequestResponse> list(UUID taskId) {
        return requests.findAllByTaskIdOrderByCreatedAtDesc(taskId).stream().map(this::response).toList();
    }

    @Transactional
    public TaskDurationRequestResponse create(UUID taskId, UUID organizationId, UUID requesterId,
                                               TaskDurationRequestCreate input) {
        var task = tasks.findByIdAndProjectSpaceOrganizationId(taskId, organizationId)
                .orElseThrow(() -> new NotFoundException(ErrorCode.TASK_NOT_FOUND));
        LocalDate currentEnd = later(task.getDueDate(), task.getBaselineEnd());
        if (currentEnd == null) throw new BadRequestException(ErrorCode.TASK_NOT_SCHEDULED);
        if (!input.requestedEndDate().isAfter(currentEnd)) throw new BadRequestException(ErrorCode.DURATION_REQUEST_MUST_EXTEND);
        if (requests.existsByTaskIdAndStatus(taskId, TaskDurationRequestStatus.PENDING))
            throw new ConflictException(ErrorCode.DURATION_REQUEST_PENDING);
        var requester = users.findByIdAndOrganizationId(requesterId, organizationId)
                .orElseThrow(() -> new NotFoundException(ErrorCode.ACTIVE_MEMBER_NOT_FOUND));
        TaskDurationRequest item = new TaskDurationRequest();
        item.setTask(task);
        item.setRequester(requester);
        item.setRequestedEndDate(input.requestedEndDate());
        item.setReason(input.reason().trim());
        TaskDurationRequest saved = requests.save(item);
        activity.record(taskId, task.getProject().getId(), requesterId, "DURATION_REQUESTED",
                "Demande de prolongation jusqu’au " + input.requestedEndDate(), "Date de fin", currentEnd.toString(), input.requestedEndDate().toString());
        return response(saved);
    }

    @Transactional
    public TaskDurationRequestResponse review(UUID taskId, UUID requestId, UUID organizationId, UUID reviewerId,
                                              TaskDurationRequestReview input) {
        var item = requests.findByIdAndTaskId(requestId, taskId)
                .orElseThrow(() -> new NotFoundException(ErrorCode.DURATION_REQUEST_NOT_FOUND));
        var task = tasks.findByIdAndProjectSpaceOrganizationId(taskId, organizationId)
                .orElseThrow(() -> new NotFoundException(ErrorCode.TASK_NOT_FOUND));
        if (item.getStatus() != TaskDurationRequestStatus.PENDING) throw new ConflictException(ErrorCode.DURATION_REQUEST_ALREADY_REVIEWED);
        var reviewer = users.findByIdAndOrganizationId(reviewerId, organizationId)
                .orElseThrow(() -> new NotFoundException(ErrorCode.ACTIVE_MEMBER_NOT_FOUND));
        LocalDate previousEnd = later(task.getDueDate(), task.getBaselineEnd());
        if (input.approved()) {
            if (task.getStatus() == com.workspan.workspanbackend.entity.TaskStatus.DONE)
                throw new ConflictException(ErrorCode.DURATION_REQUEST_COMPLETED_TASK);
            if (previousEnd != null && !item.getRequestedEndDate().isAfter(previousEnd))
                throw new ConflictException(ErrorCode.DURATION_REQUEST_DATE_ALREADY_UPDATED);
            if (task.getDueDate() == null || task.getDueDate().isBefore(item.getRequestedEndDate())) task.setDueDate(item.getRequestedEndDate());
            if (task.getBaselineEnd() == null || task.getBaselineEnd().isBefore(item.getRequestedEndDate())) task.setBaselineEnd(item.getRequestedEndDate());
            if (task.getProject().getBaselineEnd() == null || task.getProject().getBaselineEnd().isBefore(item.getRequestedEndDate()))
                task.getProject().setBaselineEnd(item.getRequestedEndDate());
            activity.record(taskId, task.getProject().getId(), reviewerId, "DURATION_APPROVED",
                    "Prolongation approuvée jusqu’au " + item.getRequestedEndDate(), "Date de fin",
                    previousEnd == null ? null : previousEnd.toString(), item.getRequestedEndDate().toString());
            item.setStatus(TaskDurationRequestStatus.APPROVED);
        } else {
            item.setStatus(TaskDurationRequestStatus.REJECTED);
            activity.record(taskId, task.getProject().getId(), reviewerId, "DURATION_REJECTED",
                    "Demande de prolongation refusée", null, null, null);
        }
        item.setReviewer(reviewer);
        item.setReviewedAt(Instant.now());
        item.setReviewNote(input.note() == null || input.note().isBlank() ? null : input.note().trim());
        return response(requests.save(item));
    }

    private LocalDate later(LocalDate first, LocalDate second) {
        if (first == null) return second;
        if (second == null) return first;
        return first.isAfter(second) ? first : second;
    }

    private TaskDurationRequestResponse response(TaskDurationRequest item) {
        var task = item.getTask();
        LocalDate currentEnd = later(task.getDueDate(), task.getBaselineEnd());
        return new TaskDurationRequestResponse(item.getId(), task.getId(), item.getRequester().getId(),
                item.getRequester().getDisplayName(), currentEnd, item.getRequestedEndDate(), item.getReason(),
                item.getStatus().name(), item.getReviewer() == null ? null : item.getReviewer().getDisplayName(),
                item.getReviewedAt(), item.getReviewNote(), item.getCreatedAt());
    }
}
