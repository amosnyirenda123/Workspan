import { apiClient } from './http'

export type DeadlineReminder = { type: 'DEADLINE'; id: string; taskId: string; taskName: string; projectName: string; dueDate: string; createdAt: string; read: boolean }
export const reminderService = {
  async list(): Promise<DeadlineReminder[]> { return (await apiClient.get<DeadlineReminder[]>('/reminders')).data },
  async markRead(id: string): Promise<DeadlineReminder> { return (await apiClient.patch<DeadlineReminder>(`/reminders/${encodeURIComponent(id)}/read`)).data },
}

export type TaskCompletionNotification = { type: 'TASK_COMPLETED'; id: string; taskId: string; taskName: string; projectName: string; createdAt: string; read: boolean }
export const taskCompletionNotificationService = {
  async list(): Promise<TaskCompletionNotification[]> { return (await apiClient.get<TaskCompletionNotification[]>('/task-completion-notifications')).data },
  async markRead(id: string): Promise<TaskCompletionNotification> { return (await apiClient.patch<TaskCompletionNotification>(`/task-completion-notifications/${encodeURIComponent(id)}/read`)).data },
}
