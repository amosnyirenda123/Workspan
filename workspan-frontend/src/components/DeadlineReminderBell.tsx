import { useEffect, useState } from 'react'
import { reminderService, taskCompletionNotificationService, type DeadlineReminder, type TaskCompletionNotification } from '../api/reminderService'
import { getApiErrorMessage } from '../api/http'
import './deadline-reminders.css'

export function DeadlineReminderBell() {
  const [items, setItems] = useState<(DeadlineReminder | TaskCompletionNotification)[]>([])
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const refresh = () => void Promise.all([reminderService.list(), taskCompletionNotificationService.list()]).then(([deadlines, completions]) => {
      if (active) { setItems([...deadlines, ...completions].sort((a, b) => b.createdAt.localeCompare(a.createdAt))); setError('') }
    }).catch(cause => { if (active) setError(getApiErrorMessage(cause, 'Notifications indisponibles.')) })
    refresh(); const timer = window.setInterval(refresh, 5 * 60 * 1000)
    return () => { active = false; window.clearInterval(timer) }
  }, [])
  async function markRead(item: DeadlineReminder | TaskCompletionNotification) {
    try {
      const updated = item.type === 'DEADLINE'
        ? await reminderService.markRead(item.id)
        : await taskCompletionNotificationService.markRead(item.id)
      setItems(current => current.map(value => value.id === updated.id && value.type === updated.type ? updated : value))
    }
    catch (cause) { setError(getApiErrorMessage(cause, 'Impossible de marquer le rappel comme lu.')) }
  }
  const unread = items.filter(item => !item.read).length
  return <div className="deadline-reminder-center">
    <button type="button" className="deadline-reminder-trigger" aria-label={`${unread} notification(s) non lue(s)`} aria-expanded={open} onClick={() => setOpen(value => !value)}><span aria-hidden="true">♢</span>{unread > 0 && <b>{unread > 9 ? '9+' : unread}</b>}</button>
    {open && <section className="deadline-reminder-popover" aria-label="Notifications"><header><div><strong>Notifications</strong><small>Échéances et tâches terminées</small></div><button type="button" onClick={() => setOpen(false)} aria-label="Fermer">×</button></header>{error && <p className="deadline-reminder-error">{error}</p>}{items.length === 0 ? <p className="deadline-reminder-empty">Aucune notification pour le moment.</p> : items.map(item => <article key={`${item.type}-${item.id}`} className={item.read ? '' : 'unread'}><div><strong>{item.taskName}</strong><small>{item.projectName} · {item.type === 'TASK_COMPLETED' ? `Tâche terminée le ${new Date(item.createdAt).toLocaleDateString('fr-FR')}` : `Échéance le ${new Date(`${item.dueDate}T00:00:00`).toLocaleDateString('fr-FR')}`}</small></div>{!item.read && <button type="button" onClick={() => void markRead(item)}>Lu</button>}</article>)}</section>}
  </div>
}
