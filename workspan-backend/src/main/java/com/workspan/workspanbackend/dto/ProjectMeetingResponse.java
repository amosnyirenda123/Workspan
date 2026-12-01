package com.workspan.workspanbackend.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ProjectMeetingResponse(UUID id, UUID projectId, String subject, String description,
                                     Instant startsAt, Instant endsAt, String organizerName,
                                     List<Attendee> attendees, Instant createdAt) {
    public record Attendee(UUID id, String name) {}
}
