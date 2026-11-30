import { useEffect, useState, type FormEvent } from 'react'
import { getApiErrorMessage } from '../../api/http'
import { spaceService } from '../../api/spaceService'
import type { Space, SpaceRequest } from '../../api/types'
import type { EffectiveAccess } from '../../api/types'
import { canOrganization, canSpace } from '../../api/accessPermissions'

const emptyForm: SpaceRequest = { name: '', description: '' }

export function SpacesManager({ onChange, access }: { onChange: () => void; access: EffectiveAccess | null }) {
  const [spaces, setSpaces] = useState<Space[]>([])
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    spaceService.list({ signal: controller.signal }).then(setSpaces).catch(cause => {
      if (!controller.signal.aborted) setError(getApiErrorMessage(cause, 'Impossible de charger les espaces.'))
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      const request = { ...emptyForm, name: name.trim(), description: description.trim() || null }
      const saved = editingId ? await spaceService.update(editingId, request) : await spaceService.create(request)
      setSpaces(current => editingId ? current.map(item => item.id === saved.id ? saved : item) : [...current, saved].sort((a, b) => a.name.localeCompare(b.name)))
      setName(''); setDescription(''); setEditingId(null); onChange()
    } catch (cause) { setError(getApiErrorMessage(cause, 'Impossible d’enregistrer cet espace.')) }
    finally { setSaving(false) }
  }

  function edit(space: Space) { setName(space.name); setDescription(space.description ?? ''); setEditingId(space.id); setError('') }
  function cancelEdit() { setName(''); setDescription(''); setEditingId(null) }

  async function remove(space: Space) {
    if (!window.confirm(`Supprimer l’espace « ${space.name} » ?`)) return
    setSaving(true); setError('')
    try {
      await spaceService.remove(space.id)
      setSpaces(current => current.filter(item => item.id !== space.id)); onChange()
    } catch (cause) { setError(getApiErrorMessage(cause, 'Suppression impossible. Cet espace contient peut-être des projets.')) }
    finally { setSaving(false) }
  }

  return <div className="crud-layout">
    {(canOrganization(access, 'space.create') || !!editingId) && <section className="form-panel crud-form-panel">
      <div className="form-panel-heading"><div className="form-icon">E</div><div><h2>{editingId ? 'Modifier l’espace' : 'Nouvel espace'}</h2><p>Les espaces regroupent les projets de votre organisation.</p></div></div>
      <form className="organization-form space-form" onSubmit={submit}><div className="form-grid">
        <div className="form-field full-width"><label htmlFor="space-name">Nom de l’espace <span>*</span></label><input id="space-name" required maxLength={50} value={name} onChange={event => setName(event.target.value)} placeholder="Ex. Produit, Marketing, Opérations" /><small className="field-hint">Choisissez un nom court que votre équipe reconnaîtra facilement.</small></div>
        <div className="form-field full-width"><label htmlFor="space-description">Description et objectif</label><textarea id="space-description" maxLength={500} rows={4} value={description} onChange={event => setDescription(event.target.value)} placeholder="À quoi sert cet espace ? Quelle équipe ou quel type de projets y travaillera ?" /><small className="field-hint">Facultatif · 500 caractères maximum</small></div>
      </div>
        {error && <div className="alert form-alert" role="alert">{error}</div>}
        <div className="form-actions"><button className="primary-button" disabled={saving}>{saving ? 'Enregistrement…' : editingId ? 'Enregistrer' : 'Créer l’espace'}</button>{editingId && <button type="button" className="secondary-button" onClick={cancelEdit}>Annuler</button>}</div>
      </form>
    </section>}
    <section className="crud-list-panel space-list-panel" aria-live="polite">
      <div className="section-heading"><div><h2>Espaces de travail</h2><p>Chaque espace organise une équipe, ses projets et ses ressources.</p></div><span className="count-pill">{spaces.length}</span></div>
      {loading ? <div className="empty-state">Chargement des espaces…</div> : spaces.length ? spaces.map(space => <article className="crud-row space-row" key={space.id}><div className="crud-symbol violet">E</div><div className="crud-row-main"><strong>{space.name}</strong>{space.description && <small className="space-description">{space.description}</small>}<small>Créé le {new Date(space.createdAt).toLocaleDateString('fr-FR')}</small></div><div className="crud-actions">{canSpace(access, space.id, 'space.edit') && <button className="secondary-button" disabled={saving} onClick={() => edit(space)}>Modifier</button>}{canSpace(access, space.id, 'space.delete') && <button className="danger-button" disabled={saving} onClick={() => void remove(space)}>Supprimer</button>}</div></article>) : <div className="empty-state"><strong>Aucun espace</strong><p>Créez votre premier espace pour commencer.</p></div>}
    </section>
  </div>
}
