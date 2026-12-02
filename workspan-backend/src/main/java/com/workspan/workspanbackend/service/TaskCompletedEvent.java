package com.workspan.workspanbackend.service;

import java.util.UUID;

public record TaskCompletedEvent(UUID taskId, UUID eventId) {}
