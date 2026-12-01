package com.workspan.workspanbackend.dto;

import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.UUID;

public record ProjectContributorRequest(@NotNull List<UUID> spaceIds) {}
