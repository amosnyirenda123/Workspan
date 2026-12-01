import { useEffect, useState, type FormEvent } from 'react'
import { getApiErrorMessage } from '../../api/http'
import { taskService } from '../../api/taskService'
import type { Task, TaskActivity, TaskComment } from '../../api/types'
import './task-comments.css'

export function TaskCommentsPanel({ task, canComment, onClose }: { task: Task; canComment: boolean; onClose: () => void }) {
  const [items, setItems] = useState<TaskComment[]>([])
  const [events, setEvents] = useState<TaskActivity[]>([])
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    Promise.all([taskService.comments(task.id), taskService.activity(task.id)])
      .then(([comments, activity]) => { if (active) { setItems(comments); setEvents(activity) } })
      .catch(cause => { if (active) setError(getApiErrorMessage(cause, 'Impossible de charger la discussion de la tâche.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [task.id])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      const item = await taskService.addComment(task.id, body)
      setItems(current => [...current, item]); setBody('')
      setEvents(await taskService.activity(task.id))
    } catch (cause) { setError(getApiErrorMessage(cause, 'Impossible d’ajouter le commentaire.')) }
    finally { setSaving(false) }
  }

  return <div className="task-comments-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className="task-comments-panel" role="dialog" aria-modal="true" aria-labelledby="task-comments-title">
      <header><div><span className="task-workspace-eyebrow">SUIVI DE LA TÂCHE</span><h2 id="task-comments-title">{task.name}</h2><p>Échangez avec l’équipe et consultez les modifications.</p></div><button type="button" aria-label="Fermer" onClick={onClose}>×</button></header>
      <div className="task-comments-list">{loading ? <p>Chargement…</p> : <>
        <section><h3>Discussion</h3>{items.length ? items.map(item => <article key={item.id}><div><strong>{item.authorName}</strong><time>{new Date(item.createdAt).toLocaleString('fr-FR')}</time></div><p>{item.body}</p></article>) : <p className="task-comments-empty">Aucun commentaire pour le moment.</p>}</section>
        <section className="task-activity-list"><h3>Historique des modifications</h3>{events.length ? events.map(item => <article key={item.id}><div><strong>{item.actorName}</strong><time>{new Date(item.createdAt).toLocaleString('fr-FR')}</time></div><p>{item.summary}</p>{item.fieldName && <div className="task-activity-change"><span>{item.fieldName}</span><div><del>{item.oldValue ?? '—'}</del><span aria-hidden="true">→</span><strong>{item.newValue ?? '—'}</strong></div></div>}</article>) : <p>Aucune activité enregistrée.</p>}</section>
      </>}</div>
      {error && <div className="alert" role="alert">{error}</div>}
      {canComment && <form onSubmit={submit}><label htmlFor="task-comment-body">Ajouter un commentaire</label><textarea id="task-comment-body" maxLength={2000} required value={body} onChange={event => setBody(event.target.value)} placeholder="Écrivez votre message…"/><button className="primary-button" disabled={saving || !body.trim()}>{saving ? 'Envoi…' : 'Publier'}</button></form>}
    </section>
  </div>
}
