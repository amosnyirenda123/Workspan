import { useEffect, useState } from 'react'
import { reminderService, type DeadlineReminder } from '../api/reminderService'
import { getApiErrorMessage } from '../api/http'
import './deadline-reminders.css'

export function DeadlineReminderBell() {
  const [items, setItems] = useState<DeadlineReminder[]>([])
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const refresh = () => void reminderService.list().then(value => { if (active) { setItems(value); setError('') } }).catch(cause => { if (active) setError(getApiErrorMessage(cause, 'Rappels indisponibles.')) })
    refresh(); const timer = window.setInterval(refresh, 5 * 60 * 1000)
    return () => { active = false; window.clearInterval(timer) }
  }, [])
  async function markRead(item: DeadlineReminder) {
    try { const updated = await reminderService.markRead(item.id); setItems(current => current.map(value => value.id === updated.id ? updated : value)) }
    catch (cause) { setError(getApiErrorMessage(cause, 'Impossible de marquer le rappel comme lu.')) }
  }
  const unread = items.filter(item => !item.read).length
  return <div className="deadline-reminder-center">
    <button type="button" className="deadline-reminder-trigger" aria-label={`${unread} rappel(s) non lu(s)`} aria-expanded={open} onClick={() => setOpen(value => !value)}><span aria-hidden="true">♢</span>{unread > 0 && <b>{unread > 9 ? '9+' : unread}</b>}</button>
    {open && <section className="deadline-reminder-popover" aria-label="Rappels d’échéance"><header><div><strong>Échéances</strong><small>Rappels de vos tâches assignées</small></div><button type="button" onClick={() => setOpen(false)} aria-label="Fermer">×</button></header>{error && <p className="deadline-reminder-error">{error}</p>}{items.length === 0 ? <p className="deadline-reminder-empty">Aucun rappel pour le moment.</p> : items.map(item => <article key={item.id} className={item.read ? '' : 'unread'}><div><strong>{item.taskName}</strong><small>{item.projectName} · échéance le {new Date(`${item.dueDate}T00:00:00`).toLocaleDateString('fr-FR')}</small></div>{!item.read && <button type="button" onClick={() => void markRead(item)}>Lu</button>}</article>)}</section>}
  </div>
}
