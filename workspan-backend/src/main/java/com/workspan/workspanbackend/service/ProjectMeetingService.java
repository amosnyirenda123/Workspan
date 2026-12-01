package com.workspan.workspanbackend.service;

import com.workspan.workspanbackend.dto.MeetingAttendeeOption;
import com.workspan.workspanbackend.dto.ProjectMeetingRequest;
import com.workspan.workspanbackend.dto.ProjectMeetingResponse;
import com.workspan.workspanbackend.entity.HumanResource;
import com.workspan.workspanbackend.entity.ProjectMeeting;
import com.workspan.workspanbackend.exception.BadRequestException;
import com.workspan.workspanbackend.exception.ConflictException;
import com.workspan.workspanbackend.exception.ErrorCode;
import com.workspan.workspanbackend.exception.NotFoundException;
import com.workspan.workspanbackend.repository.ProjectMeetingRepository;
import com.workspan.workspanbackend.repository.ProjectRepository;
import com.workspan.workspanbackend.repository.ProjectResourceAllocationRepository;
import com.workspan.workspanbackend.repository.UserAccountRepository;
import org.hibernate.Hibernate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.beans.factory.annotation.Value;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class ProjectMeetingService {
    private static final Logger log = LoggerFactory.getLogger(ProjectMeetingService.class);
    private final ProjectMeetingRepository meetings;
    private final ProjectRepository projects;
    private final ProjectResourceAllocationRepository allocations;
    private final UserAccountRepository users;
    private final JavaMailSender mail;
    private final String mailFrom;
    private final String frontendUrl;

    public ProjectMeetingService(ProjectMeetingRepository meetings, ProjectRepository projects,
                                 ProjectResourceAllocationRepository allocations, UserAccountRepository users, JavaMailSender mail,
                                 @Value("${workspan.mail.from:no-reply@workspan.local}") String mailFrom,
                                 @Value("${workspan.frontend-url:http://localhost:5173}") String frontendUrl) {
        this.meetings = meetings; this.projects = projects; this.allocations = allocations; this.users = users;
        this.mail = mail; this.mailFrom = mailFrom; this.frontendUrl = frontendUrl;
    }

    public List<ProjectMeetingResponse> list(UUID projectId, UUID organizationId) {
        requireProject(projectId, organizationId);
        return meetings.findAllByProjectIdOrderByStartsAtAsc(projectId).stream().map(this::response).toList();
    }

    public List<MeetingAttendeeOption> attendees(UUID projectId, UUID organizationId) {
        var project = requireProject(projectId, organizationId);
        return allocations.findAllByProjectIdOrderByResourceTypeAscResourceNameAsc(projectId).stream()
                .map(allocation -> Hibernate.unproxy(allocation.getResource()))
                .filter(HumanResource.class::isInstance).map(HumanResource.class::cast)
                .map(HumanResource::getUser).filter(java.util.Objects::nonNull)
                .filter(user -> user.getOrganization().getId().equals(organizationId) && "ACTIVE".equals(user.getStatus()))
                .map(user -> new MeetingAttendeeOption(user.getId(), user.getDisplayName()))
                .distinct().sorted(java.util.Comparator.comparing(MeetingAttendeeOption::displayName, String.CASE_INSENSITIVE_ORDER)).toList();
    }

    @Transactional
    public ProjectMeetingResponse create(UUID projectId, UUID organizationId, UUID organizerId, ProjectMeetingRequest request) {
        var project = requireProject(projectId, organizationId);
        if (!request.endsAt().isAfter(request.startsAt()) || Duration.between(request.startsAt(), request.endsAt()).compareTo(Duration.ofHours(8)) > 0 || !request.startsAt().isAfter(Instant.now()))
            throw new BadRequestException(ErrorCode.MEETING_TIME_INVALID);
        if (request.attendeeIds().isEmpty()) throw new BadRequestException(ErrorCode.MEETING_ATTENDEE_REQUIRED);
        Set<UUID> selectedIds = new HashSet<>(request.attendeeIds());
        if (selectedIds.size() != request.attendeeIds().size()) throw new BadRequestException(ErrorCode.MEETING_ATTENDEE_INVALID);
        Set<UUID> eligibleIds = attendees(projectId, organizationId).stream().map(MeetingAttendeeOption::userId).collect(java.util.stream.Collectors.toSet());
        if (!eligibleIds.containsAll(selectedIds)) throw new BadRequestException(ErrorCode.MEETING_ATTENDEE_INVALID);
        selectedIds.add(organizerId);
        var selectedUsers = users.findAllById(selectedIds);
        for (ProjectMeeting existing : meetings.findAllByStartsAtBeforeAndEndsAtAfter(request.endsAt(), request.startsAt())) {
            boolean conflict = existing.getAttendees().stream().anyMatch(attendee -> selectedIds.contains(attendee.getId()));
            if (conflict) throw new ConflictException(ErrorCode.MEETING_ATTENDEE_CONFLICT);
        }
        var organizer = users.findByIdAndOrganizationId(organizerId, organizationId)
                .orElseThrow(() -> new NotFoundException(ErrorCode.ACTIVE_MEMBER_NOT_FOUND));
        ProjectMeeting meeting = new ProjectMeeting();
        meeting.setProject(project); meeting.setOrganizer(organizer); meeting.setSubject(request.subject().trim());
        meeting.setDescription(request.description() == null || request.description().isBlank() ? null : request.description().trim());
        meeting.setStartsAt(request.startsAt()); meeting.setEndsAt(request.endsAt()); meeting.setAttendees(new HashSet<>(selectedUsers));
        ProjectMeeting saved = meetings.save(meeting);
        sendInvitation(saved);
        return response(saved);
    }

    @Transactional
    public void delete(UUID projectId, UUID meetingId, UUID organizationId) {
        requireProject(projectId, organizationId);
        ProjectMeeting meeting = meetings.findByIdAndProjectId(meetingId, projectId)
                .orElseThrow(() -> new NotFoundException(ErrorCode.MEETING_NOT_FOUND));
        sendCancellation(meeting);
        meetings.delete(meeting);
    }

    private com.workspan.workspanbackend.entity.Project requireProject(UUID projectId, UUID organizationId) {
        return projects.findByIdAndSpaceOrganizationId(projectId, organizationId)
                .orElseThrow(() -> new NotFoundException(ErrorCode.PROJECT_NOT_FOUND));
    }

    private ProjectMeetingResponse response(ProjectMeeting meeting) {
        return new ProjectMeetingResponse(meeting.getId(), meeting.getProject().getId(), meeting.getSubject(), meeting.getDescription(),
                meeting.getStartsAt(), meeting.getEndsAt(), meeting.getOrganizer().getDisplayName(),
                meeting.getAttendees().stream().map(user -> new ProjectMeetingResponse.Attendee(user.getId(), user.getDisplayName())).toList(), meeting.getCreatedAt());
    }

    private void sendInvitation(ProjectMeeting meeting) {
        for (var attendee : meeting.getAttendees()) try {
            SimpleMailMessage message = new SimpleMailMessage(); message.setFrom(mailFrom); message.setTo(attendee.getEmail());
            message.setSubject("Invitation : " + meeting.getSubject());
            message.setText("Bonjour " + attendee.getDisplayName() + ",\n\nVous êtes invité(e) à la réunion « " + meeting.getSubject() + " » du projet « " + meeting.getProject().getName() + " ».\nDébut : " + meeting.getStartsAt() + "\nFin : " + meeting.getEndsAt() + (meeting.getDescription() == null ? "" : "\n\nOrdre du jour : " + meeting.getDescription()) + "\n\nConsultez votre espace : " + frontendUrl.replaceAll("/$", "") + "/organizations");
            mail.send(message);
        } catch (RuntimeException failure) { log.warn("Could not deliver meeting invitation for meeting {}", meeting.getId()); }
    }

    private void sendCancellation(ProjectMeeting meeting) {
        for (var attendee : meeting.getAttendees()) try {
            SimpleMailMessage message = new SimpleMailMessage(); message.setFrom(mailFrom); message.setTo(attendee.getEmail());
            message.setSubject("Réunion annulée : " + meeting.getSubject());
            message.setText("Bonjour " + attendee.getDisplayName() + ",\n\nLa réunion « " + meeting.getSubject() + " » du projet « " + meeting.getProject().getName() + " » prévue le " + meeting.getStartsAt() + " a été annulée.");
            mail.send(message);
        } catch (RuntimeException failure) { log.warn("Could not deliver meeting cancellation for meeting {}", meeting.getId()); }
    }
}
