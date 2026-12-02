package com.workspan.workspanbackend.service;

import com.workspan.workspanbackend.dto.TaskCompletionNotificationResponse;
import com.workspan.workspanbackend.entity.Project;
import com.workspan.workspanbackend.entity.Task;
import com.workspan.workspanbackend.entity.TaskCompletionNotification;
import com.workspan.workspanbackend.entity.UserAccount;
import com.workspan.workspanbackend.repository.TaskCompletionNotificationRepository;
import com.workspan.workspanbackend.repository.TaskManagerRecipientRepository;
import com.workspan.workspanbackend.repository.TaskRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.event.TransactionPhase;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class TaskCompletionNotificationService {
    private static final Logger log = LoggerFactory.getLogger(TaskCompletionNotificationService.class);
    private final TaskRepository tasks;
    private final TaskManagerRecipientRepository managers;
    private final TaskCompletionNotificationRepository notifications;
    private final JavaMailSender mail;
    private final String from;
    private final String frontendUrl;

    public TaskCompletionNotificationService(TaskRepository tasks, TaskManagerRecipientRepository managers,
                                             TaskCompletionNotificationRepository notifications, JavaMailSender mail,
                                             @Value("${workspan.mail.from:no-reply@workspan.local}") String from,
                                             @Value("${workspan.frontend-url:http://localhost:5173}") String frontendUrl) {
        this.tasks = tasks;
        this.managers = managers;
        this.notifications = notifications;
        this.mail = mail;
        this.from = from;
        this.frontendUrl = frontendUrl;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onTaskCompleted(TaskCompletedEvent event) {
        notifyProjectManagers(event);
    }

    @Transactional
    public void notifyProjectManagers(TaskCompletedEvent event) {
        Task task = tasks.findById(event.taskId()).orElse(null);
        if (task == null || task.getStatus() != com.workspan.workspanbackend.entity.TaskStatus.DONE) return;
        Project project = task.getProject();
        UUID organizationId = project.getSpace().getOrganization().getId();
        List<UserAccount> recipients = managers.findProjectManagers(organizationId, project.getSpace().getId(), project.getId());
        if (recipients.isEmpty()) {
            log.info("Task {} was completed but no active project manager role is assigned", task.getId());
            return;
        }
        for (UserAccount recipient : recipients) {
            TaskCompletionNotification notification = new TaskCompletionNotification();
            notification.setTask(task);
            notification.setUser(recipient);
            notification.setEventKey(event.eventId().toString());
            notification = notifications.saveAndFlush(notification);
            try {
                SimpleMailMessage message = new SimpleMailMessage();
                message.setFrom(from);
                message.setTo(recipient.getEmail());
                message.setSubject("Tâche terminée : " + task.getName());
                message.setText("Bonjour " + recipient.getDisplayName() + ",\n\n"
                        + "La tâche « " + task.getName() + " » du projet « " + project.getName() + " » vient de passer au statut Terminée.\n\n"
                        + "Connectez-vous à Workspan pour consulter le projet : " + frontendUrl);
                mail.send(message);
                notification.setEmailSentAt(Instant.now());
                notifications.save(notification);
            } catch (RuntimeException failure) {
                log.warn("Could not email task completion notification {} to user {}", notification.getId(), recipient.getId());
            }
        }
    }

    @Transactional(readOnly = true)
    public List<TaskCompletionNotificationResponse> list(UUID userId) {
        return notifications.findTop50ByUserIdOrderByCreatedAtDesc(userId).stream().map(this::response).toList();
    }

    @Transactional
    public TaskCompletionNotificationResponse markRead(UUID userId, UUID notificationId) {
        TaskCompletionNotification notification = notifications.findByIdAndUserId(notificationId, userId).orElseThrow();
        if (notification.getReadAt() == null) notification.setReadAt(Instant.now());
        return response(notifications.save(notification));
    }

    private TaskCompletionNotificationResponse response(TaskCompletionNotification item) {
        return new TaskCompletionNotificationResponse(item.getId(), item.getTask().getId(), item.getTask().getName(),
                item.getTask().getProject().getName(), item.getCreatedAt(), item.getReadAt() != null, "TASK_COMPLETED");
    }
}
