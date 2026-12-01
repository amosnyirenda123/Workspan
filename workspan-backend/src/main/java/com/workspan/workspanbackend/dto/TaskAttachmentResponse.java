package com.workspan.workspanbackend.dto;

import java.time.Instant;
import java.util.UUID;

public record TaskAttachmentResponse(UUID id, UUID taskId, String originalName, String contentType,
                                     long sizeBytes, String uploadedByName, Instant createdAt) {}
