import { useEffect, useState, type FormEvent } from 'react'
import { getApiErrorMessage } from '../../api/http'
import { taskService } from '../../api/taskService'
import type { Task, TaskDurationRequest } from '../../api/types'
import './task-duration-requests.css'

const plusWeek = (date: string | null) => {
  const next = date ? new Date(`${date}T00:00:00`) : new Date()
  next.setDate(next.getDate() + 7)
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`
}
const dateLabel = (date: string | null) => date ? new Date(`${date}T00:00:00`).toLocaleDateString('fr-FR') : '—'
const stateLabel = { PENDING: 'À examiner', APPROVED: 'Approuvée', REJECTED: 'Refusée' } as const

export function TaskDurationRequestsPanel({ task, canReview, onClose, onChanged }: { task: Task; canReview: boolean; onClose: () => void; onChanged: () => void }) {
  const [items, setItems] = useState<TaskDurationRequest[]>([])
  const [endDate, setEndDate] = useState(() => plusWeek(task.dueDate ?? task.baselineEnd))
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const hasCurrentEnd = !!(task.dueDate || task.baselineEnd)

  async function reload() {
    setError('')
    try { setItems(await taskService.durationRequests(task.id)) }
    catch (cause) { setError(getApiErrorMessage(cause, 'Impossible de charger les demandes.')) }
    finally { setLoading(false) }
  }
  useEffect(() => { void reload() }, [task.id])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      const saved = await taskService.requestDuration(task.id, endDate, reason.trim())
      setItems(current => [saved, ...current]); setReason(''); onChanged()
    } catch (cause) { setError(getApiErrorMessage(cause, 'Impossible d’envoyer la demande.')) }
    finally { setSaving(false) }
  }

  async function review(item: TaskDurationRequest, approved: boolean) {
    setSaving(true); setError('')
    try {
      const saved = await taskService.reviewDuration(task.id, item.id, approved, note.trim())
      setItems(current => current.map(value => value.id === saved.id ? saved : value)); setNote(''); onChanged()
    } catch (cause) { setError(getApiErrorMessage(cause, 'Impossible de traiter cette demande.')) }
    finally { setSaving(false) }
  }

  return <div className="task-duration-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className="task-duration-panel" role="dialog" aria-modal="true" aria-labelledby="task-duration-title">
      <header><div><span className="task-workspace-eyebrow">PLANIFICATION</span><h2 id="task-duration-title">Prolongation de tâche</h2><p>{task.name}</p></div><button type="button" aria-label="Fermer" onClick={onClose}>×</button></header>
      {error && <div className="alert" role="alert">{error}</div>}
      <div className="task-duration-current"><span>Fin actuellement planifiée</span><strong>{dateLabel(task.dueDate ?? task.baselineEnd)}</strong></div>
      {!hasCurrentEnd && <p className="task-duration-unscheduled">Planifiez d’abord une date de fin pour pouvoir demander une prolongation.</p>}
      <form onSubmit={event => void submit(event)} className="task-duration-form">
        <div className="form-field"><label htmlFor="duration-end-date">Nouvelle date de fin</label><input id="duration-end-date" type="date" min={plusWeek(task.dueDate ?? task.baselineEnd)} required value={endDate} onChange={event => setEndDate(event.target.value)} /></div>
        <div className="form-field"><label htmlFor="duration-reason">Motif</label><textarea id="duration-reason" required maxLength={500} rows={3} value={reason} onChange={event => setReason(event.target.value)} placeholder="Réunion, conflit de disponibilité, travail supplémentaire…" /></div>
        <button type="submit" className="primary-button" disabled={saving || !reason.trim() || !hasCurrentEnd}>Envoyer la demande</button>
      </form>
      <div className="task-duration-history"><h3>Demandes précédentes</h3>
        {loading ? <p>Chargement…</p> : items.length ? items.map(item => <article key={item.id}>
          <div className="task-duration-item-heading"><div><strong>{item.requesterName}</strong><small>Fin demandée : {dateLabel(item.requestedEndDate)}</small></div><span className={`task-duration-status ${item.status.toLowerCase()}`}>{stateLabel[item.status]}</span></div>
          <p>{item.reason}</p>
          {item.reviewNote && <small className="task-duration-note">Réponse : {item.reviewNote}</small>}
          {canReview && item.status === 'PENDING' && <div className="task-duration-review"><input aria-label="Note de réponse" maxLength={500} value={note} onChange={event => setNote(event.target.value)} placeholder="Ajouter une note (facultatif)" /><button type="button" className="secondary-button" disabled={saving} onClick={() => void review(item, false)}>Refuser</button><button type="button" className="primary-button" disabled={saving} onClick={() => void review(item, true)}>Approuver</button></div>}
        </article>) : <p>Aucune demande pour cette tâche.</p>}
      </div>
    </section>
  </div>
}
