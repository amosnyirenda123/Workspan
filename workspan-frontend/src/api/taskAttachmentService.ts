import { apiClient } from './http'
import type { TaskAttachment } from './types'

const base = (taskId: string) => `/tasks/${encodeURIComponent(taskId)}/attachments`

export const taskAttachmentService = {
  async list(taskId: string): Promise<TaskAttachment[]> {
    return (await apiClient.get<TaskAttachment[]>(base(taskId))).data
  },
  async upload(taskId: string, file: File): Promise<TaskAttachment> {
    const form = new FormData()
    form.append('file', file)
    return (await apiClient.post<TaskAttachment>(base(taskId), form)).data
  },
  async download(taskId: string, attachmentId: string): Promise<Blob> {
    return (await apiClient.get<Blob>(`${base(taskId)}/${encodeURIComponent(attachmentId)}/content`, { responseType: 'blob' })).data
  },
  async remove(taskId: string, attachmentId: string): Promise<void> {
    await apiClient.delete(`${base(taskId)}/${encodeURIComponent(attachmentId)}`)
  },
}
