package com.workspan.workspanbackend.repository;

import com.workspan.workspanbackend.entity.TaskCompletionNotification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TaskCompletionNotificationRepository extends JpaRepository<TaskCompletionNotification, UUID> {
    @EntityGraph(attributePaths = {"task", "task.project", "user"})
    List<TaskCompletionNotification> findTop50ByUserIdOrderByCreatedAtDesc(UUID userId);

    Optional<TaskCompletionNotification> findByIdAndUserId(UUID id, UUID userId);

    void deleteAllByTaskId(UUID taskId);
}
