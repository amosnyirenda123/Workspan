package com.workspan.workspanbackend.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record DeadlineReminderResponse(UUID id, UUID taskId, String taskName, String projectName, LocalDate dueDate, Instant createdAt, boolean read, String type) {}
