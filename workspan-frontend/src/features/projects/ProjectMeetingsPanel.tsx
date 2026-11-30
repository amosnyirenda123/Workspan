import { useEffect, useState, type FormEvent } from 'react'
import { getApiErrorMessage } from '../../api/http'
import { meetingService } from '../../api/meetingService'
import type { MeetingAttendeeOption, Project, ProjectMeeting } from '../../api/types'
import './project-meetings.css'

const localInput = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
const defaults = () => { const start = new Date(); start.setHours(start.getHours() + 1, 0, 0, 0); const end = new Date(start); end.setHours(end.getHours() + 1); return { start: localInput(start), end: localInput(end) } }
const dateTimeLabel = (value: string) => new Date(value).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

export function ProjectMeetingsPanel({ project, canManage, onClose }: { project: Project; canManage: boolean; onClose: () => void }) {
  const initial = defaults()
  const [items, setItems] = useState<ProjectMeeting[]>([])
  const [attendees, setAttendees] = useState<MeetingAttendeeOption[]>([])
  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')
  const [startsAt, setStartsAt] = useState(initial.start)
  const [endsAt, setEndsAt] = useState(initial.end)
  const [selected, setSelected] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([meetingService.list(project.id), canManage ? meetingService.attendees(project.id) : Promise.resolve([])])
      .then(([meetings, options]) => { if (active) { setItems(meetings); setAttendees(options) } })
      .catch(cause => { if (active) setError(getApiErrorMessage(cause, 'Impossible de charger les réunions.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [project.id, canManage])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      const saved = await meetingService.create(project.id, { subject: subject.trim(), description: description.trim() || null, startsAt: new Date(startsAt).toISOString(), endsAt: new Date(endsAt).toISOString(), attendeeIds: selected })
      setItems(current => [...current, saved].sort((a, b) => a.startsAt.localeCompare(b.startsAt)))
      setSubject(''); setDescription(''); setSelected([])
    } catch (cause) { setError(getApiErrorMessage(cause, 'Impossible de planifier cette réunion.')) }
    finally { setSaving(false) }
  }

  async function remove(item: ProjectMeeting) {
    if (!window.confirm(`Annuler la réunion « ${item.subject} » ?`)) return
    setSaving(true); setError('')
    try { await meetingService.remove(project.id, item.id); setItems(current => current.filter(value => value.id !== item.id)) }
    catch (cause) { setError(getApiErrorMessage(cause, 'Impossible d’annuler cette réunion.')) }
    finally { setSaving(false) }
  }

  return <div className="project-meetings-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className="project-meetings-panel" role="dialog" aria-modal="true" aria-labelledby="project-meetings-title">
      <header><div><span className="task-workspace-eyebrow">COORDINATION</span><h2 id="project-meetings-title">Réunions du projet</h2><p>{project.name} · les invitations vérifient les conflits de disponibilité.</p></div><button type="button" aria-label="Fermer" onClick={onClose}>×</button></header>
      {error && <div className="alert" role="alert">{error}</div>}
      {canManage && <form className="project-meeting-form" onSubmit={event => void submit(event)}>
        <div className="form-field"><label htmlFor="meeting-subject">Objet</label><input id="meeting-subject" required maxLength={160} value={subject} onChange={event => setSubject(event.target.value)} placeholder="Point d’avancement" /></div>
        <div className="project-meeting-times"><div className="form-field"><label htmlFor="meeting-start">Début</label><input id="meeting-start" type="datetime-local" required value={startsAt} onChange={event => setStartsAt(event.target.value)} /></div><div className="form-field"><label htmlFor="meeting-end">Fin</label><input id="meeting-end" type="datetime-local" required min={startsAt} value={endsAt} onChange={event => setEndsAt(event.target.value)} /></div></div>
        <div className="form-field"><label htmlFor="meeting-description">Ordre du jour</label><textarea id="meeting-description" rows={2} maxLength={1000} value={description} onChange={event => setDescription(event.target.value)} placeholder="Sujets à traiter…" /></div>
        <fieldset className="project-meeting-attendees"><legend>Inviter les personnes affectées au projet</legend>{attendees.length ? attendees.map(person => <label key={person.userId}><input type="checkbox" checked={selected.includes(person.userId)} onChange={event => setSelected(current => event.target.checked ? [...current, person.userId] : current.filter(id => id !== person.userId))} /><span>{person.displayName}</span></label>) : <p>Aucun employé avec un compte n’est affecté à ce projet.</p>}</fieldset>
        <button type="submit" className="primary-button" disabled={saving || !selected.length}>{saving ? 'Planification…' : 'Planifier et inviter'}</button>
      </form>}
      <div className="project-meeting-list"><h3>Agenda</h3>{loading ? <p>Chargement…</p> : items.length ? items.map(item => <article key={item.id}>
        <div className="project-meeting-date"><strong>{dateTimeLabel(item.startsAt)}</strong><span>→ {new Date(item.endsAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span></div>
        <div className="project-meeting-info"><strong>{item.subject}</strong><small>Organisée par {item.organizerName} · {item.attendees.length} invité(s)</small>{item.description && <p>{item.description}</p>}<small>{item.attendees.map(person => person.name).join(', ')}</small></div>
        {canManage && <button type="button" className="danger-button" disabled={saving} onClick={() => void remove(item)}>Annuler</button>}
      </article>) : <p>Aucune réunion planifiée.</p>}</div>
    </section>
  </div>
}
