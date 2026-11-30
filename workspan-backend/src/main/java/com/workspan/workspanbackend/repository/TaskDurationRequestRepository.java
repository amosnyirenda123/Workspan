package com.workspan.workspanbackend.repository;

import com.workspan.workspanbackend.entity.TaskDurationRequest;
import com.workspan.workspanbackend.entity.TaskDurationRequestStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TaskDurationRequestRepository extends JpaRepository<TaskDurationRequest, UUID> {
    List<TaskDurationRequest> findAllByTaskIdOrderByCreatedAtDesc(UUID taskId);
    Optional<TaskDurationRequest> findByIdAndTaskId(UUID id, UUID taskId);
    boolean existsByTaskIdAndStatus(UUID taskId, TaskDurationRequestStatus status);
    void deleteAllByTaskId(UUID taskId);
}
