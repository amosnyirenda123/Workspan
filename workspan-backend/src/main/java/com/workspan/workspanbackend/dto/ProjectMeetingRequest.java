package com.workspan.workspanbackend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ProjectMeetingRequest(@NotBlank @Size(max = 160) String subject,
                                    @NotNull Instant startsAt,
                                    @NotNull Instant endsAt,
                                    @Size(max = 1000) String description,
                                    @NotNull List<UUID> attendeeIds) {}
