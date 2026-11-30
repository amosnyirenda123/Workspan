import { apiClient } from './http'

export type DeadlineReminder = { id: string; taskId: string; taskName: string; projectName: string; dueDate: string; createdAt: string; read: boolean }
export const reminderService = {
  async list(): Promise<DeadlineReminder[]> { return (await apiClient.get<DeadlineReminder[]>('/reminders')).data },
  async markRead(id: string): Promise<DeadlineReminder> { return (await apiClient.patch<DeadlineReminder>(`/reminders/${encodeURIComponent(id)}/read`)).data },
}
