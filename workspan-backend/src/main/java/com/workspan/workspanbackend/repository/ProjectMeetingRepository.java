package com.workspan.workspanbackend.repository;

import com.workspan.workspanbackend.entity.ProjectMeeting;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface ProjectMeetingRepository extends JpaRepository<ProjectMeeting, UUID> {
    @EntityGraph(attributePaths = {"organizer", "attendees"})
    List<ProjectMeeting> findAllByProjectIdAndEndsAtAfterOrderByStartsAtAsc(UUID projectId, Instant after);
    @EntityGraph(attributePaths = {"organizer", "attendees"})
    List<ProjectMeeting> findAllByProjectIdOrderByStartsAtAsc(UUID projectId);
    @EntityGraph(attributePaths = {"organizer", "attendees", "project"})
    List<ProjectMeeting> findAllByStartsAtBeforeAndEndsAtAfter(Instant before, Instant after);
    @EntityGraph(attributePaths = {"attendees", "project"})
    List<ProjectMeeting> findAllByProjectSpaceIdAndStartsAtBeforeAndEndsAtAfter(UUID spaceId, Instant before, Instant after);
    java.util.Optional<ProjectMeeting> findByIdAndProjectId(UUID id, UUID projectId);
}
