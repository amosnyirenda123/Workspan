package com.workspan.workspanbackend.service;

import com.workspan.workspanbackend.dto.WorkCalendarExceptionRequest;
import com.workspan.workspanbackend.dto.WorkCalendarExceptionResponse;
import com.workspan.workspanbackend.entity.HumanResource;
import com.workspan.workspanbackend.entity.Resource;
import com.workspan.workspanbackend.entity.Space;
import com.workspan.workspanbackend.entity.WorkCalendarException;
import com.workspan.workspanbackend.exception.BadRequestException;
import com.workspan.workspanbackend.exception.ErrorCode;
import com.workspan.workspanbackend.exception.NotFoundException;
import com.workspan.workspanbackend.repository.ResourceRepository;
import com.workspan.workspanbackend.repository.SpaceRepository;
import com.workspan.workspanbackend.repository.WorkCalendarExceptionRepository;
import org.hibernate.Hibernate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class WorkCalendarService {
    private final WorkCalendarExceptionRepository exceptions;
    private final SpaceRepository spaces;
    private final ResourceRepository resources;

    public WorkCalendarService(WorkCalendarExceptionRepository exceptions, SpaceRepository spaces, ResourceRepository resources) {
        this.exceptions = exceptions;
        this.spaces = spaces;
        this.resources = resources;
    }

    public List<WorkCalendarExceptionResponse> list(UUID spaceId, UUID organizationId) {
        requireSpace(spaceId, organizationId);
        return exceptions.findAllBySpaceIdOrderByDateAsc(spaceId).stream().map(this::response).toList();
    }

    @Transactional
    public WorkCalendarExceptionResponse save(UUID spaceId, UUID organizationId, WorkCalendarExceptionRequest request) {
        Space space = requireSpace(spaceId, organizationId);
        Resource resource = null;
        if (request.resourceId() != null) {
            resource = resources.findByIdAndSpaceOrganizationId(request.resourceId(), organizationId)
                    .orElseThrow(() -> new NotFoundException(ErrorCode.RESOURCE_NOT_FOUND));
            if (!resource.getSpace().getId().equals(spaceId) || !(Hibernate.unproxy(resource) instanceof HumanResource))
                throw new BadRequestException(ErrorCode.CALENDAR_RESOURCE_INVALID);
        }
        Resource selectedResource = resource;
        WorkCalendarException exception = exceptions.findAllBySpaceIdAndDateBetweenOrderByDateAsc(spaceId, request.date(), request.date()).stream()
                .filter(item -> item.getResource() == null ? selectedResource == null : selectedResource != null && item.getResource().getId().equals(selectedResource.getId()))
                .findFirst().orElseGet(WorkCalendarException::new);
        exception.setSpace(space);
        exception.setResource(resource);
        exception.setDate(request.date());
        exception.setAvailableHours(request.availableHours());
        exception.setDescription(request.description() == null ? null : request.description().trim());
        return response(exceptions.save(exception));
    }

    @Transactional
    public void delete(UUID spaceId, UUID organizationId, UUID exceptionId) {
        requireSpace(spaceId, organizationId);
        WorkCalendarException exception = exceptions.findByIdAndSpaceId(exceptionId, spaceId)
                .orElseThrow(() -> new NotFoundException(ErrorCode.CALENDAR_EXCEPTION_NOT_FOUND));
        exceptions.delete(exception);
    }

    private Space requireSpace(UUID spaceId, UUID organizationId) {
        return spaces.findByIdAndOrganizationId(spaceId, organizationId)
                .orElseThrow(() -> new NotFoundException(ErrorCode.SPACE_NOT_FOUND));
    }

    private WorkCalendarExceptionResponse response(WorkCalendarException exception) {
        Resource resource = exception.getResource() == null ? null : (Resource) Hibernate.unproxy(exception.getResource());
        return new WorkCalendarExceptionResponse(exception.getId(), exception.getDate(), resource == null ? null : resource.getId(),
                resource == null ? null : resource.getName(), exception.getAvailableHours(), exception.getDescription());
    }
}
