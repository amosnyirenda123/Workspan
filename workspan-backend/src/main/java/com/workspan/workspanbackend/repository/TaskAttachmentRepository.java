package com.workspan.workspanbackend.repository;

import com.workspan.workspanbackend.entity.TaskAttachment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TaskAttachmentRepository extends JpaRepository<TaskAttachment, UUID> {
    List<TaskAttachment> findAllByTaskIdOrderByCreatedAtDesc(UUID taskId);
    Optional<TaskAttachment> findByIdAndTaskProjectSpaceOrganizationId(UUID id, UUID organizationId);
    Optional<TaskAttachment> findByIdAndTaskIdAndTaskProjectSpaceOrganizationId(UUID id, UUID taskId, UUID organizationId);
}
