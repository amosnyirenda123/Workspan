import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { taskAttachmentService } from '../../api/taskAttachmentService'
import { getApiErrorMessage } from '../../api/http'
import type { Task, TaskAttachment } from '../../api/types'
import './task-attachments.css'

const MAX_FILE_BYTES = 20 * 1024 * 1024
const formatSize = (bytes: number) => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} Ko` : `${(bytes / 1024 / 1024).toFixed(1)} Mo`

export function TaskAttachmentsPanel({ task, canManage, onClose }: { task: Task; canManage: boolean; onClose: () => void }) {
  const [items, setItems] = useState<TaskAttachment[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  async function reload() {
    setError('')
    try { setItems(await taskAttachmentService.list(task.id)) }
    catch (cause) { setError(getApiErrorMessage(cause, 'Impossible de charger les pièces jointes.')) }
  }

  useEffect(() => { void reload().finally(() => setLoading(false)) }, [task.id])

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    event.target.value = ''
    if (file.size > MAX_FILE_BYTES) { setError('Le fichier dépasse la limite de 20 Mo.'); return }
    setBusy(true); setError('')
    try {
      const saved = await taskAttachmentService.upload(task.id, file)
      setItems(current => [saved, ...current])
    } catch (cause) { setError(getApiErrorMessage(cause, 'Impossible de joindre ce fichier.')) }
    finally { setBusy(false) }
  }

  async function download(item: TaskAttachment) {
    setBusy(true); setError('')
    try {
      const blob = await taskAttachmentService.download(task.id, item.id)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url; anchor.download = item.originalName; anchor.click()
      URL.revokeObjectURL(url)
    } catch (cause) { setError(getApiErrorMessage(cause, 'Impossible de télécharger ce fichier.')) }
    finally { setBusy(false) }
  }

  async function remove(item: TaskAttachment) {
    if (!window.confirm(`Supprimer « ${item.originalName} » ?`)) return
    setBusy(true); setError('')
    try {
      await taskAttachmentService.remove(task.id, item.id)
      setItems(current => current.filter(existing => existing.id !== item.id))
    } catch (cause) { setError(getApiErrorMessage(cause, 'Impossible de supprimer ce fichier.')) }
    finally { setBusy(false) }
  }

  return <div className="task-attachments-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className="task-attachments-panel" role="dialog" aria-modal="true" aria-labelledby="task-attachments-title">
      <header><div><span className="task-workspace-eyebrow">FICHIERS DE LA TÂCHE</span><h2 id="task-attachments-title">{task.name}</h2><p>Documents partagés avec les personnes autorisées sur cette tâche.</p></div><button type="button" aria-label="Fermer" onClick={onClose}>×</button></header>
      {canManage && <div className="task-attachments-upload"><div><strong>Ajouter un fichier</strong><small>PDF, documents Office, CSV, images ou texte · 20 Mo maximum</small></div><input ref={inputRef} type="file" hidden accept=".pdf,.txt,.csv,.png,.jpg,.jpeg,.docx,.xlsx,.pptx" onChange={event => void upload(event)} /><button type="button" className="primary-button" disabled={busy} onClick={() => inputRef.current?.click()}>{busy ? 'Patientez…' : 'Choisir un fichier'}</button></div>}
      {error && <div className="alert" role="alert">{error}</div>}
      <div className="task-attachments-list" aria-live="polite">
        {loading ? <p className="task-attachments-empty">Chargement des fichiers…</p> : items.length ? items.map(item => <article key={item.id}><div className="task-attachment-icon" aria-hidden="true">↧</div><div className="task-attachment-info"><strong title={item.originalName}>{item.originalName}</strong><small>{formatSize(item.sizeBytes)} · {item.uploadedByName} · {new Date(item.createdAt).toLocaleDateString('fr-FR')}</small></div><button type="button" className="secondary-button" disabled={busy} onClick={() => void download(item)}>Télécharger</button>{canManage && <button type="button" className="danger-button" disabled={busy} onClick={() => void remove(item)}>Supprimer</button>}</article>) : <div className="task-attachments-empty"><span aria-hidden="true">↧</span><strong>Aucun fichier pour le moment</strong><p>{canManage ? 'Ajoutez un document utile au suivi de la tâche.' : 'Les documents ajoutés apparaîtront ici.'}</p></div>}
      </div>
    </section>
  </div>
}
