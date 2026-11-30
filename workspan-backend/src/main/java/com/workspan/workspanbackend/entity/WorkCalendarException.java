package com.workspan.workspanbackend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Index;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Date-specific exception to a space's standard Monday-Friday, eight-hour work calendar. */
@Entity
@Table(name = "work_calendar_exceptions", indexes = @Index(name = "idx_calendar_space_date", columnList = "space_id,calendar_date"))
public class WorkCalendarException extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "space_id", nullable = false)
    private Space space;

    /** Null means this exception applies to the whole space (for example, a public holiday). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "resource_id")
    private Resource resource;

    @NotNull
    @Column(name = "calendar_date", nullable = false)
    private LocalDate date;

    @NotNull @DecimalMin("0.00") @DecimalMax("24.00") @Digits(integer = 2, fraction = 2)
    @Column(name = "available_hours", nullable = false, precision = 4, scale = 2)
    private BigDecimal availableHours;

    @Size(max = 160)
    @Column(length = 160)
    private String description;

    public Space getSpace() { return space; }
    public void setSpace(Space space) { this.space = space; }
    public Resource getResource() { return resource; }
    public void setResource(Resource resource) { this.resource = resource; }
    public LocalDate getDate() { return date; }
    public void setDate(LocalDate date) { this.date = date; }
    public BigDecimal getAvailableHours() { return availableHours; }
    public void setAvailableHours(BigDecimal availableHours) { this.availableHours = availableHours; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
