package com.workspan.workspanbackend.service;

import com.workspan.workspanbackend.dto.DeadlineReminderResponse;
import com.workspan.workspanbackend.entity.*;
import com.workspan.workspanbackend.repository.DeadlineReminderRepository;
import com.workspan.workspanbackend.repository.TaskRepository;
import com.workspan.workspanbackend.repository.TaskResourceAllocationRepository;
import com.workspan.workspanbackend.repository.UserAccountRepository;
import org.hibernate.Hibernate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.time.Instant;
import java.util.*;
import java.time.ZoneId;

@Service
public class DeadlineReminderService {
    private static final Logger log = LoggerFactory.getLogger(DeadlineReminderService.class);
    private final TaskRepository tasks;
    private final TaskResourceAllocationRepository allocations;
    private final DeadlineReminderRepository reminders;
    private final UserAccountRepository users;
    private final JavaMailSender mail;
    private final int leadDays;
    private final String from;
    private final ZoneId zone;

    public DeadlineReminderService(TaskRepository tasks, TaskResourceAllocationRepository allocations, DeadlineReminderRepository reminders,
                                   UserAccountRepository users, JavaMailSender mail,
                                   @Value("${workspan.reminders.lead-days:3}") int leadDays,
                                   @Value("${workspan.reminders.zone:Africa/Casablanca}") String zone,
                                   @Value("${workspan.mail.from:no-reply@workspan.local}") String from) {
        this.tasks = tasks; this.allocations = allocations; this.reminders = reminders; this.users = users; this.mail = mail;
        this.leadDays = Math.max(0, Math.min(30, leadDays)); this.from = from; this.zone = ZoneId.of(zone);
    }

    @Scheduled(cron = "${workspan.reminders.cron:0 0 8 * * *}", zone = "${workspan.reminders.zone:Africa/Casablanca}")
    @Transactional
    public void deliverDueReminders() {
        LocalDate today = LocalDate.now(zone);
        LocalDate reminderCutoff = today.plusDays(leadDays);
        for (Task task : tasks.findAllByDueDateLessThanEqualAndStatusNot(reminderCutoff, TaskStatus.DONE)) {
            Set<UUID> recipientIds = new HashSet<>();
            for (TaskResourceAllocation allocation : allocations.findAllByTaskId(task.getId())) {
                Resource raw = (Resource) Hibernate.unproxy(allocation.getProjectResourceAllocation().getResource());
                if (raw instanceof HumanResource human && human.getUser() != null && "ACTIVE".equals(human.getUser().getStatus())) recipientIds.add(human.getUser().getId());
            }
            for (UUID recipientId : recipientIds) {
                UserAccount user = users.findById(recipientId).orElse(null);
                if (user == null) continue;
                DeadlineReminder reminder = reminders.findByTaskIdAndUserIdAndDueDate(task.getId(), recipientId, task.getDueDate()).orElseGet(() -> {
                    DeadlineReminder created = new DeadlineReminder(); created.setTask(task); created.setUser(user); created.setDueDate(task.getDueDate());
                    return reminders.save(created);
                });
                if (reminder.getEmailSentAt() == null || reminder.getEmailSentAt().atZone(zone).toLocalDate().isBefore(today)) {
                    try {
                        SimpleMailMessage message = new SimpleMailMessage(); message.setFrom(from); message.setTo(user.getEmail());
                        boolean overdue = task.getDueDate().isBefore(today);
                        message.setSubject((overdue ? "En retard : " : "Echeance proche : ") + task.getName());
                        message.setText("Bonjour " + user.getDisplayName() + ",\n\nLa tache « " + task.getName() + " » du projet « " + task.getProject().getName() + " » n'est pas terminee et son echeance "
                                + (overdue ? "etait le " : "est le ") + task.getDueDate() + ".\n\nConnectez-vous a Workspan pour consulter son avancement.");
                        mail.send(message); reminder.setEmailSentAt(Instant.now()); reminders.save(reminder);
                    } catch (RuntimeException failure) { log.warn("Could not send deadline reminder {} to user {}", reminder.getId(), user.getId()); }
                }
            }
        }
    }

    @Transactional(readOnly = true)
    public List<DeadlineReminderResponse> list(UUID userId) {
        return reminders.findTop50ByUserIdOrderByCreatedAtDesc(userId).stream().map(this::response).toList();
    }

    @Transactional
    public DeadlineReminderResponse markRead(UUID userId, UUID reminderId) {
        DeadlineReminder reminder = reminders.findByIdAndUserId(reminderId, userId).orElseThrow();
        if (reminder.getReadAt() == null) reminder.setReadAt(Instant.now());
        return response(reminders.save(reminder));
    }

    private DeadlineReminderResponse response(DeadlineReminder item) {
        return new DeadlineReminderResponse(item.getId(), item.getTask().getId(), item.getTask().getName(), item.getTask().getProject().getName(), item.getDueDate(), item.getCreatedAt(), item.getReadAt() != null, "DEADLINE");
    }
}
