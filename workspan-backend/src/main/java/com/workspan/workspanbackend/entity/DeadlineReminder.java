package com.workspan.workspanbackend.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "deadline_reminders", uniqueConstraints = @UniqueConstraint(name = "uk_deadline_reminder_recipient", columnNames = {"task_id", "user_id", "due_date"}))
public class DeadlineReminder extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "task_id", nullable = false) @org.hibernate.annotations.OnDelete(action = org.hibernate.annotations.OnDeleteAction.CASCADE)
    private Task task;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "user_id", nullable = false) @org.hibernate.annotations.OnDelete(action = org.hibernate.annotations.OnDeleteAction.CASCADE)
    private UserAccount user;
    @Column(name = "due_date", nullable = false) private LocalDate dueDate;
    @Column(name = "read_at") private Instant readAt;
    @Column(name = "email_sent_at") private Instant emailSentAt;
    public Task getTask() { return task; }
    public void setTask(Task task) { this.task = task; }
    public UserAccount getUser() { return user; }
    public void setUser(UserAccount user) { this.user = user; }
    public LocalDate getDueDate() { return dueDate; }
    public void setDueDate(LocalDate dueDate) { this.dueDate = dueDate; }
    public Instant getReadAt() { return readAt; }
    public void setReadAt(Instant readAt) { this.readAt = readAt; }
    public Instant getEmailSentAt() { return emailSentAt; }
    public void setEmailSentAt(Instant emailSentAt) { this.emailSentAt = emailSentAt; }
}
