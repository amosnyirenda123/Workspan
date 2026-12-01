package com.workspan.workspanbackend.controller;

import com.workspan.workspanbackend.dto.WorkCalendarExceptionRequest;
import com.workspan.workspanbackend.dto.WorkCalendarExceptionResponse;
import com.workspan.workspanbackend.service.WorkCalendarService;
import com.workspan.workspanbackend.service.WorkspaceAccess;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/workload/spaces/{spaceId}/calendar")
@Tag(name = "Work calendar", description = "Space holidays and employee availability exceptions")
@SecurityRequirement(name = "sessionCookie")
public class WorkCalendarController {
    private final WorkCalendarService calendar;
    private final WorkspaceAccess access;

    public WorkCalendarController(WorkCalendarService calendar, WorkspaceAccess access) {
        this.calendar = calendar;
        this.access = access;
    }

    @GetMapping
    @Operation(summary = "List workload calendar exceptions for a space")
    public List<WorkCalendarExceptionResponse> list(@PathVariable UUID spaceId, HttpSession session) {
        access.requireSpacePermission(session, spaceId, "workload.view");
        return calendar.list(spaceId, access.organizationId(session));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Add or update a space holiday or employee availability exception")
    public WorkCalendarExceptionResponse save(@PathVariable UUID spaceId, @Valid @RequestBody WorkCalendarExceptionRequest request, HttpSession session) {
        access.requireSpacePermission(session, spaceId, "workload.manage");
        return calendar.save(spaceId, access.organizationId(session), request);
    }

    @DeleteMapping("/{exceptionId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a workload calendar exception")
    public void delete(@PathVariable UUID spaceId, @PathVariable UUID exceptionId, HttpSession session) {
        access.requireSpacePermission(session, spaceId, "workload.manage");
        calendar.delete(spaceId, access.organizationId(session), exceptionId);
    }
}
