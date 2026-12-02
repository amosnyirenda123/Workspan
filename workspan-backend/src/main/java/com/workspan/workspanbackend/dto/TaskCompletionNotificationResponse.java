package com.workspan.workspanbackend.dto;

import java.time.Instant;
import java.util.UUID;

public record TaskCompletionNotificationResponse(UUID id, UUID taskId, String taskName, String projectName,
                                                 Instant createdAt, boolean read, String type) {}
