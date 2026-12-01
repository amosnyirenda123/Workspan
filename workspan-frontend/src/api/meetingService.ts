import { apiClient } from './http'
import type { MeetingAttendeeOption, ProjectMeeting } from './types'

const base = (projectId: string) => `/projects/${encodeURIComponent(projectId)}/meetings`

export const meetingService = {
  async list(projectId: string): Promise<ProjectMeeting[]> { return (await apiClient.get<ProjectMeeting[]>(base(projectId))).data },
  async attendees(projectId: string): Promise<MeetingAttendeeOption[]> { return (await apiClient.get<MeetingAttendeeOption[]>(`${base(projectId)}/attendees`)).data },
  async create(projectId: string, payload: { subject: string; description: string | null; startsAt: string; endsAt: string; attendeeIds: string[] }): Promise<ProjectMeeting> { return (await apiClient.post<ProjectMeeting>(base(projectId), payload)).data },
  async remove(projectId: string, meetingId: string): Promise<void> { await apiClient.delete(`${base(projectId)}/${encodeURIComponent(meetingId)}`) },
}
