package com.workspan.workspanbackend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record WorkCalendarExceptionResponse(UUID id, LocalDate date, UUID resourceId, String resourceName,
                                            BigDecimal availableHours, String description) {}
