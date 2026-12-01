package com.workspan.workspanbackend.repository;

import com.workspan.workspanbackend.entity.ProjectSpaceContributor;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ProjectSpaceContributorRepository extends JpaRepository<ProjectSpaceContributor, UUID> {
    List<ProjectSpaceContributor> findAllByProjectIdOrderBySpaceNameAsc(UUID projectId);
    List<ProjectSpaceContributor> findAllBySpaceId(UUID spaceId);
    void deleteAllByProjectId(UUID projectId);
    void deleteByProjectIdAndSpaceId(UUID projectId, UUID spaceId);
}
