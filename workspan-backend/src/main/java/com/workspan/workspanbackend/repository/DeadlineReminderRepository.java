package com.workspan.workspanbackend.repository;

import com.workspan.workspanbackend.entity.DeadlineReminder;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DeadlineReminderRepository extends JpaRepository<DeadlineReminder, UUID> {
    Optional<DeadlineReminder> findByTaskIdAndUserIdAndDueDate(java.util.UUID taskId, java.util.UUID userId, java.time.LocalDate dueDate);
    @EntityGraph(attributePaths = {"task", "task.project", "user"})
    List<DeadlineReminder> findTop50ByUserIdOrderByCreatedAtDesc(UUID userId);
    Optional<DeadlineReminder> findByIdAndUserId(UUID id, UUID userId);
}
