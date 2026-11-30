package com.workspan.workspanbackend.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record TaskDurationRequestResponse(UUID id, UUID taskId, UUID requesterId, String requesterName,
                                          LocalDate currentEndDate, LocalDate requestedEndDate, String reason,
                                          String status, String reviewerName, Instant reviewedAt, String reviewNote,
                                          Instant createdAt) {}
