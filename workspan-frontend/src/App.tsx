import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { authService } from './api/authService'
import { accessService } from './api/accessService'
import { canOrganization } from './api/accessPermissions'
import { getApiErrorMessage, onSessionExpired } from './api/http'
import { organizationService } from './api/organizationService'
import type { AuthUser, EffectiveAccess, Organization } from './api/types'
import { WorkspaceCrud, type WorkspaceSection } from './features/workspace/WorkspaceCrud'
import { EmployeesManager } from './features/employees/EmployeesManager'
import { OrganizationSettings } from './features/workspace/OrganizationSettings'
import { PasswordResetPage } from './features/auth/PasswordResetPage'
import { DeadlineReminderBell } from './components/DeadlineReminderBell'
import './App.css'
import './design-system.css'
import './system-polish.css'

type AuthForm = { organizationName: string; displayName: string; email: string; password: string }

const NO_ORGANIZATIONS: Organization[] = []


function App() {
  /** The URL the user asked for; `pathname` below is where they actually land once permission redirects apply. */
  const [requestedPath, setPathname] = useState(() => window.location.pathname)
  const [loadedOrganizations, setOrganizations] = useState<Organization[]>([])
  const [organizationsLoading, setListLoading] = useState(true)
  const [organizationsError, setListError] = useState('')
  const [search, setSearch] = useState('')
  const [detail, setDetail] = useState<Organization | null>(null)
  const [detailError, setDetailError] = useState<{ id: string; message: string } | null>(null)
  const [authForm, setAuthForm] = useState<AuthForm>({ organizationName: '', displayName: '', email: '', password: '' })
  const [authError, setAuthError] = useState('')
  const [authMode, setAuthMode] = useState<'organization' | 'employee'>('organization')
  const [authSaving, setAuthSaving] = useState(false)
  const [authReady, setAuthReady] = useState(false)
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  /** Access loaded for a given user; it only counts while that user is still the signed-in one. */
  const [loadedAccess, setLoadedAccess] = useState<{ user: AuthUser; access: EffectiveAccess | null } | null>(null)
  const [selectedSection, setWorkspaceSection] = useState<WorkspaceSection>('overview')
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' })
  const [passwordError, setPasswordError] = useState('')
  const [passwordSaving, setPasswordSaving] = useState(false)
  /** Page to reopen after signing in again when the session expired. */
  const [returnPath, setReturnPath] = useState<string | null>(null)


  function navigate(path: string) {
    window.history.pushState({}, '', path)
    setPathname(path)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    if (!authUser) return
    let active = true
    accessService.effective()
      .then(access => { if (active) setLoadedAccess({ user: authUser, access }) })
      .catch(() => { if (active) setLoadedAccess({ user: authUser, access: null }) })
    return () => { active = false }
  }, [authUser])

  const effectiveAccess = authUser && loadedAccess?.user === authUser ? loadedAccess.access : null

  const canViewOrganization = canOrganization(effectiveAccess, 'organization.view')
  const canEditOrganization = canOrganization(effectiveAccess, 'organization.edit')
  const canUseEmployeeSection = ['employee.view', 'employee.create', 'employee.manage_accounts'].some(key => canOrganization(effectiveAccess, key)
    || Object.values(effectiveAccess?.spacePermissions ?? {}).some(permissions => permissions.includes(key)))
  const hasWorkspacePermission = (keys: string[]) => keys.some(key => canOrganization(effectiveAccess, key)
    || Object.values(effectiveAccess?.spacePermissions ?? {}).some(permissions => permissions.includes(key))
    || Object.values(effectiveAccess?.projectPermissions ?? {}).some(permissions => permissions.includes(key)))
  const canUseSpaces = hasWorkspacePermission(['space.view', 'space.create', 'space.edit', 'space.delete', 'project.create'])
  const canUseProjects = hasWorkspacePermission(['project.view', 'project.create', 'project.edit', 'project.delete', 'project.resources.manage', 'meeting.view', 'meeting.manage'])
  const canUseTasks = hasWorkspacePermission(['task.view', 'task.view.kanban', 'task.view.scrum', 'task.create', 'task.edit', 'task.delete', 'task.comment', 'task.attachment.manage', 'task.sprint.manage', 'project.resources.manage'])
  const canUseResources = hasWorkspacePermission(['resource.pool.view', 'resource.pool.manage'])
  const canUseAccessManagement = hasWorkspacePermission(['access.manage'])
  const canUseAnalytics = hasWorkspacePermission(['analytics.view'])
  const canUseGantt = hasWorkspacePermission(['gantt.view'])
  const canUseWorkload = hasWorkspacePermission(['workload.view'])
  const canViewAnalyticsEmployees = hasWorkspacePermission(['employee.view', 'employee.manage_accounts'])
  const canViewAnalyticsPools = hasWorkspacePermission(['resource.pool.view', 'resource.pool.manage', 'project.resources.manage'])
  const firstAvailableSection: WorkspaceSection = canViewOrganization ? 'overview'
    : canUseSpaces ? 'spaces' : canUseProjects ? 'projects' : canUseTasks ? 'tasks' : canUseGantt ? 'gantt'
      : canUseWorkload ? 'workload' : canUseResources ? 'resources' : canUseAccessManagement ? 'access' : canUseAnalytics ? 'analytics' : canEditOrganization ? 'settings' : 'overview'

  const sectionAllowed: Record<WorkspaceSection, boolean> = {
    overview: canViewOrganization, spaces: canUseSpaces, projects: canUseProjects, tasks: canUseTasks,
    gantt: canUseGantt, workload: canUseWorkload, resources: canUseResources, access: canUseAccessManagement, analytics: canUseAnalytics, settings: canEditOrganization,
  }
  const accessKnown = !!authUser && !!effectiveAccess
  // A section the user cannot open falls back to the first one they can.
  const workspaceSection: WorkspaceSection = !accessKnown || sectionAllowed[selectedSection] ? selectedSection : firstAvailableSection
  // Users without any workspace section but with employee rights land on /employees, and vice versa.
  const pathname = !accessKnown ? requestedPath
    : requestedPath === '/organizations' && !sectionAllowed[selectedSection] && firstAvailableSection === 'overview' && !canViewOrganization && canUseEmployeeSection ? '/employees'
      : requestedPath === '/employees' && !canUseEmployeeSection ? '/organizations'
        : requestedPath
  const detailId = pathname === '/organizations/new' ? null : /^\/organizations\/([^/]+)$/.exec(pathname)?.[1] ?? null
  const isOrganizationsPage = pathname === '/organizations'
  const isEmployeesPage = pathname === '/employees'

  // Keep the address bar on the page actually shown (cheap check, so it runs after every render).
  useEffect(() => {
    if (pathname !== window.location.pathname) window.history.replaceState({}, '', pathname)
  })

  function openWorkspaceSection(section: WorkspaceSection) {
    setWorkspaceSection(section)
    if (!isOrganizationsPage) navigate('/organizations')
  }

  useEffect(() => onSessionExpired(() => {
    const current = window.location.pathname
    const protectedPage = current.startsWith('/organizations') || current === '/employees'
    setReturnPath(protectedPage ? current : null)
    setAuthUser(null)
    setOrganizations([])
    setDetail(null)
    setAuthMode('organization')
    setAuthForm(form => ({ ...form, password: '' }))
    setAuthError('Votre session a expiré. Reconnectez-vous pour continuer.')
    // Client-side navigation (not a reload) so the message above stays visible on the login page.
    window.history.pushState({}, '', '/login')
    setPathname('/login')
  }), [])

  useEffect(() => {
    let active = true
    authService.me()
      .then(user => { if (active) setAuthUser(user) })
      .catch(() => { if (active) setAuthUser(null) })
      .finally(() => { if (active) setAuthReady(true) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!authReady) return
    if (authUser?.mustChangePassword) {
      if (pathname !== '/change-password') window.location.replace('/change-password')
      return
    }
    if (authUser && pathname === '/change-password') {
      window.location.replace('/organizations')
      return
    }
    if (authUser && pathname === '/') window.location.replace('/organizations')
    else if (!authUser && pathname !== '/' && pathname !== '/login' && pathname !== '/register' && pathname !== '/reset-password') window.location.replace('/login')
    else if (authUser && (pathname === '/login' || pathname === '/register')) window.location.replace('/organizations')
    else if (authUser && pathname === '/organizations/new') window.location.replace('/organizations')
  }, [authReady, authUser, pathname])

  async function loadOrganizations() {
    if (effectiveAccess && !canViewOrganization) return
    setListLoading(true)
    try {
      setOrganizations(await organizationService.list())
      setListError('')
    } catch (cause) {
      setListError(getApiErrorMessage(cause, 'Impossible de charger les organisations.'))
    } finally {
      setListLoading(false)
    }
  }

  useEffect(() => {
    if (!authUser || !isOrganizationsPage) return
    if (!effectiveAccess) return
    if (!canViewOrganization) return
    const controller = new AbortController()
    organizationService.list({ signal: controller.signal })
      .then(data => {
        setOrganizations(data)
        setListError('')
      })
      .catch(cause => {
        if (!controller.signal.aborted) setListError(getApiErrorMessage(cause, 'Impossible de charger les organisations.'))
      })
      .finally(() => {
        if (!controller.signal.aborted) setListLoading(false)
      })
    return () => controller.abort()
  }, [authUser, effectiveAccess, isOrganizationsPage, canViewOrganization])

  useEffect(() => {
    if (!detailId || !authUser) return

    const controller = new AbortController()
    organizationService.get(detailId, { signal: controller.signal })
      .then(setDetail)
      .catch(cause => {
        if (!controller.signal.aborted) setDetailError({
          id: detailId,
          message: getApiErrorMessage(cause, 'Impossible de charger cette organisation.'),
        })
      })
    return () => controller.abort()
  }, [detailId, authUser])

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const registering = pathname === '/register'
    setAuthSaving(true)
    setAuthError('')
    try {
      const user = registering ? await authService.register(authForm) : await authService.login({ email: authForm.email, password: authForm.password })
      setAuthUser(user)
      navigate(user.mustChangePassword ? '/change-password' : returnPath ?? '/organizations')
      setReturnPath(null)
    } catch (cause) {
      setAuthError(getApiErrorMessage(cause, 'Impossible de vous connecter.'))
    } finally { setAuthSaving(false) }
  }

  async function submitPasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPasswordError('')
    if (passwordForm.next !== passwordForm.confirm) {
      setPasswordError('Les nouveaux mots de passe ne correspondent pas.')
      return
    }
    setPasswordSaving(true)
    try {
      const user = await authService.changePassword(passwordForm.current, passwordForm.next)
      setAuthUser(user)
      setPasswordForm({ current: '', next: '', confirm: '' })
      navigate('/organizations')
    } catch (cause) {
      setPasswordError(getApiErrorMessage(cause, 'Impossible de modifier le mot de passe.'))
    } finally {
      setPasswordSaving(false)
    }
  }

  const organizations = canViewOrganization ? loadedOrganizations : NO_ORGANIZATIONS
  const listLoading = canViewOrganization && organizationsLoading
  const listError = canViewOrganization ? organizationsError : ''

  const totals = useMemo(() => organizations.reduce((sum, organization) => ({
    spaces: sum.spaces + organization.spaces,
    projects: sum.projects + organization.projects,
    tasks: sum.tasks + organization.tasks,
  }), { spaces: 0, projects: 0, tasks: 0 }), [organizations])

  const filteredOrganizations = organizations.filter(organization => organization.name.toLowerCase().includes(search.trim().toLowerCase()))
  const currentDetail = detail?.id === detailId ? detail : null
  const currentDetailError = detailError?.id === detailId ? detailError.message : ''
  const today = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())
  const workspaceTitles: Record<WorkspaceSection, string> = { overview: 'Aperçu', spaces: 'Espaces', projects: 'Projets', tasks: 'Tâches', gantt: 'Planification (Gantt)', workload: 'Charge des ressources', resources: 'Pools de ressources', access: 'Rôles et permissions', analytics: 'Analyses', settings: 'Paramètres de l’organisation' }
  const pageTitle = detailId ? 'Fiche organisation' : isEmployeesPage ? 'Employés' : isOrganizationsPage ? workspaceTitles[workspaceSection] : 'Organisations'

  async function logout() {
    await authService.logout().catch(() => undefined)
    setAuthUser(null)
    setOrganizations([])
    setReturnPath(null)
    navigate('/')
  }

  if (!authReady || (authUser === null && (pathname.startsWith('/organizations') || pathname === '/employees' || pathname === '/change-password'))) return <main className="app-shell"><section className="main-panel" style={{ margin: '12vh auto', maxWidth: 560 }}><div className="content">Chargement de votre espace…</div></section></main>

  if (pathname === '/' && !authUser) return <main className="app-shell"><section className="main-panel" style={{ maxWidth: 960, margin: '8vh auto', borderRadius: 18 }}><div className="content"><a className="brand" href="/" onClick={event => event.preventDefault()}><span className="brand-mark">W</span> Workspan</a><div className="page-heading compact-heading" style={{ marginTop: 72 }}><div><p className="eyebrow">PLANIFIEZ ENSEMBLE</p><h1>Tout votre travail, au même endroit.</h1><p className="subtitle">Créez votre espace Workspan, rassemblez vos équipes et suivez projets et tâches depuis une seule organisation.</p></div></div><div className="form-actions" style={{ justifyContent: 'flex-start' }}><button className="primary-button" onClick={() => navigate('/register')}>Créer un compte</button><button className="secondary-button" onClick={() => navigate('/login')}>Se connecter</button></div></div></section></main>

  if (pathname === '/register' || pathname === '/login') {
    const registering = pathname === '/register'
    return <main className="app-shell"><section className="main-panel" style={{ maxWidth: 560, margin: '8vh auto', borderRadius: 18 }}><div className="content"><a className="brand" href="/" onClick={event => { event.preventDefault(); navigate('/') }}><span className="brand-mark">W</span> Workspan</a><div className="page-heading compact-heading"><div><p className="eyebrow">ESPACE DE TRAVAIL</p><h1>{registering ? 'Créez votre espace' : 'Connexion'}</h1><p className="subtitle">{registering ? 'Votre organisation et votre compte administrateur seront créés ensemble.' : 'Connectez-vous à votre espace Workspan.'}</p></div></div>{!registering && <div className="auth-tabs" role="tablist" aria-label="Type de connexion"><button type="button" role="tab" aria-selected={authMode === 'organization'} className={authMode === 'organization' ? 'active' : ''} onClick={() => { setAuthMode('organization'); setAuthError('') }}>Organisation</button><button type="button" role="tab" aria-selected={authMode === 'employee'} className={authMode === 'employee' ? 'active' : ''} onClick={() => { setAuthMode('employee'); setAuthError('') }}>Employé</button></div>}<p className="auth-mode-hint">{!registering && authMode === 'employee' ? 'Utilisez les identifiants envoyés par votre organisation.' : ''}</p><section className="form-panel"><form className="organization-form" onSubmit={submitAuth}><div className="form-grid">{registering && <><div className="form-field full-width"><label htmlFor="auth-org">Nom de l’organisation <span>*</span></label><input id="auth-org" required maxLength={50} value={authForm.organizationName} onChange={event => setAuthForm({ ...authForm, organizationName: event.target.value })} /></div><div className="form-field full-width"><label htmlFor="auth-name">Votre nom <span>*</span></label><input id="auth-name" required maxLength={100} value={authForm.displayName} onChange={event => setAuthForm({ ...authForm, displayName: event.target.value })} /></div></>}<div className="form-field full-width"><label htmlFor="auth-email">E-mail <span>*</span></label><input id="auth-email" type="email" required maxLength={254} autoComplete="email" value={authForm.email} onChange={event => setAuthForm({ ...authForm, email: event.target.value })} /></div><div className="form-field full-width"><label htmlFor="auth-password">Mot de passe <span>*</span></label><input id="auth-password" type="password" required minLength={10} autoComplete={registering ? 'new-password' : 'current-password'} value={authForm.password} onChange={event => setAuthForm({ ...authForm, password: event.target.value })} /><small className="field-hint">10 caractères minimum.</small></div></div>{authError && <div className="alert form-alert" role="alert">{authError}</div>}<div className="form-actions"><button className="primary-button" type="submit" disabled={authSaving}>{authSaving ? 'Patientez…' : registering ? 'Créer mon espace' : 'Se connecter'}</button><button type="button" className="text-button" onClick={() => navigate(registering ? '/login' : '/register')}>{registering ? 'Déjà inscrit ? Connexion' : 'Créer un compte'}</button>{!registering && <button type="button" className="text-button" onClick={() => navigate('/reset-password')}>Mot de passe oublié ?</button>}</div></form></section></div></section></main>
  }

  if (pathname === '/reset-password' && !authUser) return <PasswordResetPage />

  if (pathname === '/change-password' && authUser) {
    return <main className="app-shell"><section className="main-panel" style={{ maxWidth: 560, margin: '8vh auto', borderRadius: 18 }}><div className="content"><a className="brand" href="/" onClick={event => event.preventDefault()}><span className="brand-mark">W</span> Workspan</a><div className="page-heading compact-heading"><div><p className="eyebrow">SECURITE DU COMPTE</p><h1>Choisissez un nouveau mot de passe</h1><p className="subtitle">Votre mot de passe temporaire ne peut servir qu'a la premiere connexion.</p></div></div><section className="form-panel"><form className="organization-form" onSubmit={event => void submitPasswordChange(event)}><div className="form-grid"><div className="form-field full-width"><label htmlFor="current-password">Mot de passe temporaire <span>*</span></label><input id="current-password" type="password" required autoComplete="current-password" value={passwordForm.current} onChange={event => setPasswordForm({ ...passwordForm, current: event.target.value })} /></div><div className="form-field full-width"><label htmlFor="new-password">Nouveau mot de passe <span>*</span></label><input id="new-password" type="password" required minLength={12} maxLength={128} autoComplete="new-password" value={passwordForm.next} onChange={event => setPasswordForm({ ...passwordForm, next: event.target.value })} /><small className="field-hint">12 caracteres minimum.</small></div><div className="form-field full-width"><label htmlFor="confirm-password">Confirmer le nouveau mot de passe <span>*</span></label><input id="confirm-password" type="password" required minLength={12} maxLength={128} autoComplete="new-password" value={passwordForm.confirm} onChange={event => setPasswordForm({ ...passwordForm, confirm: event.target.value })} /></div></div>{passwordError && <div className="alert form-alert" role="alert">{passwordError}</div>}<div className="form-actions"><button className="primary-button" type="submit" disabled={passwordSaving}>{passwordSaving ? 'Enregistrement...' : 'Modifier le mot de passe'}</button></div></form></section></div></section></main>
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/" onClick={event => { event.preventDefault(); navigate('/') }}><span className="brand-mark">W</span> Workspan</a>
        {canViewOrganization && <><p className="nav-label">VUE D&#x27;ENSEMBLE</p><a className={`nav-item ${isOrganizationsPage && workspaceSection === 'overview' ? 'active' : ''}`} href="/organizations" onClick={event => { event.preventDefault(); openWorkspaceSection('overview') }}><span>&#x2302;</span> Aper&#xE7;u</a></>}
        {(canUseSpaces || canUseEmployeeSection || canUseResources || canUseAccessManagement || canEditOrganization) && <p className="nav-label">CONFIGURATION</p>}
        {canUseSpaces && <a className={`nav-item ${isOrganizationsPage && workspaceSection === 'spaces' ? 'active' : ''}`} href="/organizations" onClick={event => { event.preventDefault(); openWorkspaceSection('spaces') }}><span>&#x25A6;</span> Espaces</a>}
        {canUseEmployeeSection && <a className={`nav-item ${isEmployeesPage ? 'active' : ''}`} href="/employees" onClick={event => { event.preventDefault(); navigate('/employees') }}><span>&#x2659;</span> Employ&#xE9;s</a>}
        {canUseResources && <a className={`nav-item ${isOrganizationsPage && workspaceSection === 'resources' ? 'active' : ''}`} href="/organizations" onClick={event => { event.preventDefault(); openWorkspaceSection('resources') }}><span>&#x2B21;</span> Pools de ressources</a>}
        {canUseAccessManagement && <a className={`nav-item ${isOrganizationsPage && workspaceSection === 'access' ? 'active' : ''}`} href="/organizations" onClick={event => { event.preventDefault(); openWorkspaceSection('access') }}><span>&#x26BF;</span> R&#xF4;les et permissions</a>}
        {canEditOrganization && <a className={`nav-item ${isOrganizationsPage && workspaceSection === 'settings' ? 'active' : ''}`} href="/organizations" onClick={event => { event.preventDefault(); openWorkspaceSection('settings') }}><span>&#x2699;</span> Param&#xE8;tres</a>}
        {(canUseProjects || canUseTasks || canUseGantt) && <p className="nav-label">R&#xC9;ALISATION</p>}
        {canUseProjects && <a className={`nav-item ${isOrganizationsPage && workspaceSection === 'projects' ? 'active' : ''}`} href="/organizations" onClick={event => { event.preventDefault(); openWorkspaceSection('projects') }}><span>&#x25C8;</span> Projets</a>}
        {canUseTasks && <a className={`nav-item ${isOrganizationsPage && workspaceSection === 'tasks' ? 'active' : ''}`} href="/organizations" onClick={event => { event.preventDefault(); openWorkspaceSection('tasks') }}><span>&#x2611;</span> T&#xE2;ches</a>}
        {canUseGantt && <a className={`nav-item ${isOrganizationsPage && workspaceSection === 'gantt' ? 'active' : ''}`} href="/organizations" onClick={event => { event.preventDefault(); openWorkspaceSection('gantt') }}><span>&#x25A4;</span> Planification Gantt</a>}
        {(canUseWorkload || canUseAnalytics) && <p className="nav-label">PILOTAGE</p>}
        {canUseWorkload && <a className={`nav-item ${isOrganizationsPage && workspaceSection === 'workload' ? 'active' : ''}`} href="/organizations" onClick={event => { event.preventDefault(); openWorkspaceSection('workload') }}><span>&#x25A6;</span> Charge des ressources</a>}
        {canUseAnalytics && <a className={`nav-item ${isOrganizationsPage && workspaceSection === 'analytics' ? 'active' : ''}`} href="/organizations" onClick={event => { event.preventDefault(); openWorkspaceSection('analytics') }}><span>&#x25A5;</span> Analyses</a>}
        <div className="sidebar-bottom"><div className="avatar">W</div><div><strong>Workspan</strong><small>Gestion de projets</small></div></div>
      </aside>

      <section className="main-panel">
        <header className="topbar"><span>Workspan <b>/</b> {pageTitle}</span><span className="connection"><DeadlineReminderBell />{authUser?.displayName} · <button type="button" className="logout-button" onClick={() => void logout()}>Déconnexion</button></span></header>
        <div className="content">
          {isOrganizationsPage && <>
            {workspaceSection === 'overview' && canViewOrganization && <><div className="page-heading"><div><p className="eyebrow">{today}</p><h1>Bonjour, {authUser?.displayName.split(' ')[0]} ! <span>✳</span></h1><p className="subtitle">Bienvenue dans l’espace de travail de {authUser?.organizationName}.</p></div></div>

            {listError && <div className="alert" role="alert">{listError} <button className="text-button" onClick={() => void loadOrganizations()}>Réessayer</button></div>}

            <section className="stats-grid" aria-label="Résumé de l’espace de travail">
              <article className="stat-card"><div className="stat-icon violet">◫</div><p>Organisations</p><strong>{organizations.length}</strong><small>Dans votre espace</small></article>
              <article className="stat-card"><div className="stat-icon blue">▦</div><p>Espaces</p><strong>{totals.spaces}</strong><small>Pour vos équipes</small></article>
              <article className="stat-card"><div className="stat-icon green">◈</div><p>Projets</p><strong>{totals.projects}</strong><small>En cours de suivi</small></article>
              <article className="stat-card"><div className="stat-icon orange">☑</div><p>Tâches</p><strong>{totals.tasks}</strong><small>Dans les projets</small></article>
            </section>

            <section className="organizations-panel">
              <div className="section-heading"><div><h2>Vos organisations</h2><p>Consultez vos organisations et ouvrez leur fiche détaillée.</p></div><span className="count-pill">{organizations.length} au total</span></div>
              <div className="list-toolbar"><label className="search-box"><span>⌕</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Rechercher une organisation" aria-label="Rechercher une organisation" /></label><button className="secondary-button" onClick={() => void loadOrganizations()}>↻ Actualiser</button></div>
              {listLoading ? <div className="empty-state">Chargement des organisations…</div> : organizations.length === 0 ? <div className="empty-state"><div className="empty-icon">◫</div><strong>Aucune organisation pour le moment</strong><p>Créez votre première organisation pour commencer.</p><button className="primary-button" onClick={() => navigate('/organizations/new')}>＋ Créer une organisation</button></div> : filteredOrganizations.length === 0 ? <div className="empty-state"><strong>Aucun résultat</strong><p>Essayez un autre nom d’organisation.</p></div> : <div className="org-list">{filteredOrganizations.map(organization => <button className="org-row" key={organization.id} onClick={() => navigate(`/organizations/${organization.id}`)}><div className="org-mark">{organization.name.charAt(0).toUpperCase()}</div><div className="org-name"><strong>{organization.name}</strong><small>Créée le {new Date(organization.createdAt).toLocaleDateString('fr-FR')}</small></div><div className="org-metric"><strong>{organization.spaces}</strong><small>Espaces</small></div><div className="org-metric"><strong>{organization.projects}</strong><small>Projets</small></div><div className="org-metric"><strong>{organization.tasks}</strong><small>Tâches</small></div><span className="row-arrow">›</span></button>)}</div>}
            </section></>}
            {workspaceSection === 'settings' && canEditOrganization && authUser && <div className="settings-page"><div className="page-heading"><div><p className="eyebrow">ADMINISTRATION</p><h1>Param&#xE8;tres de l’organisation</h1><p className="subtitle">G&#xE9;rez les informations et les coordonn&#xE9;es de votre espace.</p></div></div><OrganizationSettings organizationId={authUser.organizationId} onSaved={saved => setAuthUser(current => current ? { ...current, organizationName: saved.name } : current)} /></div>}
            {workspaceSection !== 'overview' && workspaceSection !== 'settings' && <WorkspaceCrud section={workspaceSection} access={effectiveAccess} canViewAnalyticsEmployees={canViewAnalyticsEmployees} canViewAnalyticsPools={canViewAnalyticsPools} onChange={() => { void loadOrganizations() }} />}
          </>}

          {isEmployeesPage && canUseEmployeeSection && <>
            <div className="page-heading"><div><p className="eyebrow">ADMINISTRATION DE L'ORGANISATION</p><h1>Employés</h1><p className="subtitle">Créez et consultez les membres de votre organisation.</p></div></div>
            <EmployeesManager onChange={() => { void loadOrganizations() }} />
          </>}

          {detailId && <>
            <button className="back-link" onClick={() => navigate('/organizations')}>← Retour aux organisations</button>
            {!currentDetail && !currentDetailError ? <section className="form-panel detail-loading">Chargement de la fiche organisation…</section> : currentDetailError ? <section className="form-panel detail-error"><div className="alert" role="alert">{currentDetailError}</div><button className="secondary-button" onClick={() => navigate('/organizations')}>Retour à la liste</button></section> : currentDetail && <>
              <div className="detail-heading"><div className="detail-avatar">{currentDetail.name.charAt(0).toUpperCase()}</div><div className="detail-title"><p className="eyebrow">FICHE ORGANISATION</p><h1>{currentDetail.name}</h1><p className="subtitle">Créée le {new Date(currentDetail.createdAt).toLocaleDateString('fr-FR', { dateStyle: 'long' })}</p></div><span className="type-pill">Organisation</span></div>
              <section className="detail-grid" aria-label="Récapitulatif de l’organisation">
                <article className="detail-card"><div className="stat-icon blue">▦</div><p>Espaces</p><strong>{currentDetail.spaces}</strong><small>Dans cette organisation</small></article>
                <article className="detail-card"><div className="stat-icon green">◈</div><p>Projets</p><strong>{currentDetail.projects}</strong><small>Dans tous les espaces</small></article>
                <article className="detail-card"><div className="stat-icon orange">☑</div><p>Tâches</p><strong>{currentDetail.tasks}</strong><small>Dans tous les projets</small></article>
              </section>
              <section className="form-panel metadata-panel"><div className="section-heading"><div><h2>Informations</h2><p>Détails enregistrés pour cette organisation.</p></div></div><dl className="metadata-list"><div><dt>Nom</dt><dd>{currentDetail.name}</dd></div>{currentDetail.description && <div><dt>Description</dt><dd>{currentDetail.description}</dd></div>}{currentDetail.website && <div><dt>Site web</dt><dd><a href={currentDetail.website} target="_blank" rel="noreferrer">{currentDetail.website}</a></dd></div>}{currentDetail.contactEmail && <div><dt>E-mail de contact</dt><dd><a href={`mailto:${currentDetail.contactEmail}`}>{currentDetail.contactEmail}</a></dd></div>}{currentDetail.phone && <div><dt>Téléphone</dt><dd><a href={`tel:${currentDetail.phone}`}>{currentDetail.phone}</a></dd></div>}<div><dt>Identifiant</dt><dd className="id-value">{currentDetail.id}</dd></div><div><dt>Date de création</dt><dd>{new Date(currentDetail.createdAt).toLocaleString('fr-FR')}</dd></div></dl></section>
            </>}
          </>}

          <footer>© 2026 Workspan <span>·</span> Pensé pour les équipes qui font avancer leurs projets.</footer>
        </div>
      </section>
    </main>
  )
}

export default App
