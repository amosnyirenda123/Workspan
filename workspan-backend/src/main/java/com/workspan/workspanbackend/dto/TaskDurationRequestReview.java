package com.workspan.workspanbackend.dto;

import jakarta.validation.constraints.Size;

public record TaskDurationRequestReview(boolean approved, @Size(max = 500) String note) {}
