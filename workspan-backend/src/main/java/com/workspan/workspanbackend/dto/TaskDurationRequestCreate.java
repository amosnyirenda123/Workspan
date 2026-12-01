package com.workspan.workspanbackend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record TaskDurationRequestCreate(@NotNull LocalDate requestedEndDate,
                                        @NotBlank @Size(max = 500) String reason) {}
