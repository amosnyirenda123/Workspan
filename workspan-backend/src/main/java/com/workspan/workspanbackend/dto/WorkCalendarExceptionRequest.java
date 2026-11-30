package com.workspan.workspanbackend.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record WorkCalendarExceptionRequest(
        @NotNull LocalDate date,
        UUID resourceId,
        @NotNull @DecimalMin("0.00") @DecimalMax("24.00") @Digits(integer = 2, fraction = 2) BigDecimal availableHours,
        @Size(max = 160) String description
) {}
