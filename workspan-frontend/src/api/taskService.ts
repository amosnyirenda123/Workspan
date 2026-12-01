import { apiClient, type RequestSignal } from './http'
import type { Task, TaskActivity, TaskComment, TaskDurationRequest, TaskRequest } from './types'

export const taskService = {
  async list(options?: RequestSignal): Promise<Task[]> { return (await apiClient.get<Task[]>('/tasks', options)).data },
  async get(id: string): Promise<Task> { return (await apiClient.get<Task>(`/tasks/${encodeURIComponent(id)}`)).data },
  async create(payload: TaskRequest): Promise<Task> { return (await apiClient.post<Task>('/tasks', payload)).data },
  async update(id: string, payload: TaskRequest): Promise<Task> { return (await apiClient.put<Task>(`/tasks/${encodeURIComponent(id)}`, payload)).data },
  async remove(id: string): Promise<void> { await apiClient.delete(`/tasks/${encodeURIComponent(id)}`) },
  async comments(id: string): Promise<TaskComment[]> { return (await apiClient.get<TaskComment[]>(`/tasks/${encodeURIComponent(id)}/comments`)).data },
  async addComment(id: string, body: string): Promise<TaskComment> { return (await apiClient.post<TaskComment>(`/tasks/${encodeURIComponent(id)}/comments`, { body })).data },
  async activity(id: string): Promise<TaskActivity[]> { return (await apiClient.get<TaskActivity[]>(`/tasks/${encodeURIComponent(id)}/activity`)).data },
  async durationRequests(id: string): Promise<TaskDurationRequest[]> { return (await apiClient.get<TaskDurationRequest[]>(`/tasks/${encodeURIComponent(id)}/duration-requests`)).data },
  async requestDuration(id: string, requestedEndDate: string, reason: string): Promise<TaskDurationRequest> { return (await apiClient.post<TaskDurationRequest>(`/tasks/${encodeURIComponent(id)}/duration-requests`, { requestedEndDate, reason })).data },
  async reviewDuration(id: string, requestId: string, approved: boolean, note: string): Promise<TaskDurationRequest> { return (await apiClient.patch<TaskDurationRequest>(`/tasks/${encodeURIComponent(id)}/duration-requests/${encodeURIComponent(requestId)}`, { approved, note })).data },
}
