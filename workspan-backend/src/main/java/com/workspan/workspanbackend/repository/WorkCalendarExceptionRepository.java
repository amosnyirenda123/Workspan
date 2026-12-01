package com.workspan.workspanbackend.repository;

import com.workspan.workspanbackend.entity.WorkCalendarException;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkCalendarExceptionRepository extends JpaRepository<WorkCalendarException, UUID> {
    List<WorkCalendarException> findAllBySpaceIdAndDateBetweenOrderByDateAsc(UUID spaceId, LocalDate from, LocalDate to);
    List<WorkCalendarException> findAllBySpaceIdOrderByDateAsc(UUID spaceId);
    Optional<WorkCalendarException> findByIdAndSpaceId(UUID id, UUID spaceId);
}
