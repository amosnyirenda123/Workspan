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
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  async function reload() {
    setError('')
    try { setItems(await taskAttachmentService.list(task.id)) }
    catch (cause) { setError(getApiErrorMessage(cause, 'Impossible de charger les pièces jointes.')) }
  }

  useEffect(() => { void reload().finally(() => setLoading(false)) }, [task.id])

  async function uploadFiles(files: FileList | File[]) {
    const selected = Array.from(files)
    if (!selected.length) return
    setBusy(true); setError('')
    const uploaded: TaskAttachment[] = []
    const failures: string[] = []
    for (const file of selected) {
      if (file.size > MAX_FILE_BYTES) { failures.push(`${file.name} (plus de 20 Mo)`); continue }
      try { uploaded.push(await taskAttachmentService.upload(task.id, file)) }
      catch (cause) { failures.push(`${file.name} (${getApiErrorMessage(cause, 'échec')})`) }
    }
    if (uploaded.length) setItems(current => [...uploaded.reverse(), ...current])
    if (failures.length) setError(`${uploaded.length ? `${uploaded.length} fichier(s) ajouté(s). ` : ''}Échec pour : ${failures.join(', ')}.`)
    setBusy(false)
  }

  function upload(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) void uploadFiles(event.target.files)
    event.target.value = ''
  }

  async function download(item: TaskAttachment) {
    setBusy(true); setError('')
    try {
      const blob = await taskAttachmentService.download(task.id, item.id)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url; anchor.download = item.originalName; anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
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
      <header><div><span className="task-workspace-eyebrow">DOCUMENTS PARTAGÉS</span><h2 id="task-attachments-title">{task.name}</h2><p>Fichiers accessibles aux personnes autorisées sur cette tâche.</p></div><button type="button" aria-label="Fermer" onClick={onClose}>×</button></header>
      {canManage && <div className={`task-attachments-upload ${dragging ? 'is-dragging' : ''}`} onDragOver={event => { event.preventDefault(); setDragging(true) }} onDragLeave={event => { const next = event.relatedTarget; if (!(next instanceof Node) || !event.currentTarget.contains(next)) setDragging(false) }} onDrop={event => { event.preventDefault(); setDragging(false); void uploadFiles(event.dataTransfer.files) }}>
        <input ref={inputRef} type="file" hidden multiple accept=".pdf,.txt,.csv,.png,.jpg,.jpeg,.docx,.xlsx,.pptx" onChange={upload} />
        <span className="task-attachments-upload-icon" aria-hidden="true">↑</span>
        <div><strong>{dragging ? 'Déposez les fichiers ici' : 'Ajoutez vos fichiers'}</strong><small>Glissez-déposez ou choisissez plusieurs fichiers · PDF, Office, CSV, images · 20 Mo par fichier</small></div>
        <button type="button" className="primary-button" disabled={busy} onClick={() => inputRef.current?.click()}>{busy ? 'Envoi en cours…' : 'Choisir des fichiers'}</button>
      </div>}
      {error && <div className="alert" role="alert">{error}</div>}
      <div className="task-attachments-list" aria-live="polite">
        {loading ? <p className="task-attachments-empty">Chargement des fichiers…</p> : items.length ? items.map(item => <article key={item.id}><div className="task-attachment-icon" aria-hidden="true">{item.contentType.startsWith('image/') ? '▧' : '↧'}</div><div className="task-attachment-info"><strong title={item.originalName}>{item.originalName}</strong><small>{formatSize(item.sizeBytes)} <span>·</span> {item.uploadedByName} <span>·</span> {new Date(item.createdAt).toLocaleDateString('fr-FR')}</small></div><button type="button" className="secondary-button" disabled={busy} onClick={() => void download(item)}>Télécharger</button>{canManage && <button type="button" className="danger-button" disabled={busy} onClick={() => void remove(item)}>Supprimer</button>}</article>) : <div className="task-attachments-empty"><span aria-hidden="true">↧</span><strong>Aucun document pour le moment</strong><p>{canManage ? 'Ajoutez les documents nécessaires pour que l’équipe les retrouve au même endroit.' : 'Les documents partagés pour cette tâche apparaîtront ici.'}</p></div>}
      </div>
    </section>
  </div>
}
