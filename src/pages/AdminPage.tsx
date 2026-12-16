import { useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft,
  Download,
  ExternalLink,
  FileText,
  Flag,
  Megaphone,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import {
  mapResource,
  mapResourcesWithUploaders,
  type ResourceRow,
} from '../lib/mapResource'
import { openResource, downloadResource, deleteResource } from '../lib/files'
import { useToast } from '../lib/toast'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import type { Resource } from '../types/resource'
import AnnouncementForm from '../components/admin/AnnouncementForm'

interface Overview {
  total_students: number
  new_students_7d: number
  total_resources: number
  uploads_7d: number
  total_bookmarks: number
  total_storage_bytes: number
  by_category: Record<string, number>
}

interface StudentRow {
  id: string
  full_name: string | null
  university: string | null
  course: string | null
  year_of_study: number | null
  joined_at: string
  upload_count: number
}

type ReportStatus = 'OPEN' | 'RESOLVED' | 'DISMISSED'

interface RawReport {
  id: string
  reason: string
  description: string | null
  status: ReportStatus
  created_at: string
  reported_by: string
  resources: ResourceRow | null
}

interface Report {
  id: string
  reason: string
  description: string | null
  status: ReportStatus
  createdAt: string
  reporterName?: string
  resource: Resource | null
}

type PageStatus = 'checking' | 'denied' | 'ready'
type Tab = 'students' | 'documents' | 'reports' | 'announce'
type ReportFilter = ReportStatus | 'ALL'

const DOCUMENT_LIMIT = 100
const REPORT_LIMIT = 200

const REASON_LABELS: Record<string, string> = {
  INCORRECT: 'Incorrect material',
  DUPLICATE: 'Duplicate',
  INAPPROPRIATE: 'Inappropriate content',
  MISLEADING_TITLE: 'Misleading title or unit',
  BROKEN_FILE: 'Broken file',
  OTHER: 'Other',
}

const STATUS_STYLES: Record<ReportStatus, string> = {
  OPEN: 'bg-amber-50 text-amber-700',
  RESOLVED: 'bg-emerald-50 text-emerald-700',
  DISMISSED: 'bg-gray-100 text-gray-500',
}

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-5 text-center font-body">
      <h1 className="font-heading text-6xl tracking-wide">404</h1>
      <p className="text-sm text-gray-500 mt-2">Page not found.</p>
      <a href="/" className="text-sm text-vault-green font-medium mt-6">
        Go to CampusVault
      </a>
    </div>
  )
}

function AdminPage() {
  const { show } = useToast()
  const [pageStatus, setPageStatus] = useState<PageStatus>('checking')
  const [adminId, setAdminId] = useState('')
  const [overview, setOverview] = useState<Overview | null>(null)
  const [students, setStudents] = useState<StudentRow[]>([])
  const [documents, setDocuments] = useState<Resource[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [tab, setTab] = useState<Tab>('students')
  const [filter, setFilter] = useState('')
  const [reportFilter, setReportFilter] = useState<ReportFilter>('OPEN')
  const [loadError, setLoadError] = useState('')
  const [pendingDelete, setPendingDelete] = useState<Resource | null>(null)
  const [deleting, setDeleting] = useState(false)

  const fetchData = useCallback(async () => {
    const [overviewRes, studentsRes, docsRes, reportsRes] = await Promise.all([
      supabase.rpc('admin_overview'),
      supabase.rpc('admin_list_students'),
      supabase
        .from('resources')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(DOCUMENT_LIMIT),
      supabase
        .from('reports')
        .select(
          'id, reason, description, status, created_at, reported_by, resources(*)'
        )
        .order('created_at', { ascending: false })
        .limit(REPORT_LIMIT),
    ])

    if (
      overviewRes.error ||
      studentsRes.error ||
      docsRes.error ||
      reportsRes.error
    ) {
      console.error(
        'Admin load errors:',
        overviewRes.error?.message,
        studentsRes.error?.message,
        docsRes.error?.message,
        reportsRes.error?.message
      )
      setLoadError('Some admin data could not be loaded.')
    } else {
      setLoadError('')
    }

    if (overviewRes.data) setOverview(overviewRes.data as Overview)
    if (studentsRes.data) setStudents(studentsRes.data as StudentRow[])

    if (docsRes.data) {
      setDocuments(
        await mapResourcesWithUploaders(docsRes.data as ResourceRow[])
      )
    }

    if (reportsRes.data) {
      const rows = reportsRes.data as unknown as RawReport[]

      // Look up names for reporters and uploaders in one query
      const ids = new Set<string>()
      rows.forEach((r) => {
        ids.add(r.reported_by)
        if (r.resources) ids.add(r.resources.uploaded_by)
      })

      const names = new Map<string, string>()
      if (ids.size > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', Array.from(ids))

        profiles?.forEach((p) => {
          if (p.full_name) names.set(p.id, p.full_name)
        })
      }

      setReports(
        rows.map((r) => ({
          id: r.id,
          reason: r.reason,
          description: r.description,
          status: r.status,
          createdAt: r.created_at,
          reporterName: names.get(r.reported_by),
          resource: r.resources
            ? mapResource(r.resources, names.get(r.resources.uploaded_by))
            : null,
        }))
      )
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const init = async () => {
      // The database decides who is an admin, not this page
      const { data: isAdmin, error: adminError } =
        await supabase.rpc('is_admin')

      if (cancelled) return

      if (adminError || isAdmin !== true) {
        setPageStatus('denied')
        return
      }

      const { data: userData } = await supabase.auth.getUser()
      if (cancelled) return
      setAdminId(userData.user?.id ?? '')

      await fetchData()
      if (cancelled) return

      setPageStatus('ready')
    }

    init()

    return () => {
      cancelled = true
    }
  }, [fetchData])

  const run = async (
    action: (resource: Resource) => Promise<void>,
    resource: Resource
  ) => {
    try {
      await action(resource)
    } catch (error) {
      show(
        error instanceof Error ? error.message : 'Something went wrong.',
        'error'
      )
    }
  }

  const updateReportStatus = async (report: Report, next: ReportStatus) => {
    const { error } = await supabase
      .from('reports')
      .update({
        status: next,
        reviewed_by: next === 'OPEN' ? null : adminId,
      })
      .eq('id', report.id)

    if (error) {
      console.error('Report update failed:', error.message)
      show('Could not update the report.', 'error')
      return
    }

    setReports((current) =>
      current.map((r) => (r.id === report.id ? { ...r, status: next } : r))
    )

    show(
      next === 'OPEN'
        ? 'Report reopened.'
        : next === 'RESOLVED'
          ? 'Report marked as resolved.'
          : 'Report dismissed.',
      'success'
    )
  }

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return

    setDeleting(true)

    try {
      await deleteResource(pendingDelete)
      show('Resource deleted.', 'success')
      await fetchData()
    } catch (error) {
      show(
        error instanceof Error ? error.message : 'Could not delete.',
        'error'
      )
    } finally {
      setDeleting(false)
      setPendingDelete(null)
    }
  }

  if (pageStatus === 'checking') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500 text-sm">Loading...</p>
      </div>
    )
  }

  if (pageStatus === 'denied') {
    return <NotFound />
  }

  const term = filter.trim().toLowerCase()
  const openReportCount = reports.filter((r) => r.status === 'OPEN').length

  const visibleStudents = students.filter((s) =>
    `${s.full_name ?? ''} ${s.university ?? ''} ${s.course ?? ''}`
      .toLowerCase()
      .includes(term)
  )

  const visibleDocuments = documents.filter((d) =>
    `${d.title} ${d.unit} ${d.category} ${d.uploaderName ?? ''}`
      .toLowerCase()
      .includes(term)
  )

  const visibleReports = reports.filter((r) => {
    if (reportFilter !== 'ALL' && r.status !== reportFilter) return false

    return `${r.resource?.title ?? ''} ${r.resource?.unit ?? ''} ${
      REASON_LABELS[r.reason] ?? r.reason
    } ${r.reporterName ?? ''}`
      .toLowerCase()
      .includes(term)
  })

  const statCards = overview
    ? [
        { label: 'Registered accounts', value: overview.total_students },
        { label: 'New this week', value: overview.new_students_7d },
        { label: 'Documents', value: overview.total_resources },
        { label: 'Uploads this week', value: overview.uploads_7d },
        { label: 'Bookmarks', value: overview.total_bookmarks },
        {
          label: 'Storage used',
          value: formatBytes(overview.total_storage_bytes),
        },
      ]
    : []

  const thClass =
    'text-left text-[10px] font-semibold uppercase tracking-wider text-gray-400 px-4 py-3 whitespace-nowrap'
  const tdClass = 'px-4 py-3 text-sm whitespace-nowrap'

  const tabClass = (active: boolean) =>
    `flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition ${
      active
        ? 'bg-vault-green text-white'
        : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
    }`

  const switchTab = (next: Tab) => {
    setTab(next)
    setFilter('')
  }

  const searchPlaceholder =
    tab === 'students'
      ? 'Search name, university, course...'
      : tab === 'documents'
        ? 'Search title, unit, uploader...'
        : 'Search title, reason, reporter...'

  return (
    <div className="min-h-screen bg-white text-vault-black font-body">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-7 space-y-8">
        {/* Header */}
        <header className="flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-vault-green mb-2">
              <ShieldCheck size={20} />
              <span className="text-xs font-semibold uppercase tracking-widest">
                Admin only
              </span>
            </div>
            <h1 className="font-heading text-4xl sm:text-5xl tracking-wide">
              ADMIN DASHBOARD
            </h1>
          </div>

          <a
            href="/"
            className="flex items-center gap-2 text-xs font-medium rounded-full border border-gray-200 px-4 py-2.5 hover:border-vault-green hover:text-vault-green transition"
          >
            <ArrowLeft size={15} />
            <span className="hidden sm:inline">Back to CampusVault</span>
            <span className="sm:hidden">Back</span>
          </a>
        </header>

        {loadError && <p className="text-sm text-red-500">{loadError}</p>}

        {/* Overview */}
        {overview && (
          <section className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              {statCards.map((card) => (
                <div
                  key={card.label}
                  className="rounded-2xl border border-gray-100 bg-gray-50 p-5"
                >
                  <p className="text-[10px] text-gray-500 uppercase tracking-wider">
                    {card.label}
                  </p>
                  <h2 className="font-heading text-4xl mt-2">{card.value}</h2>
                </div>
              ))}
            </div>

            {Object.keys(overview.by_category).length > 0 && (
              <div className="flex flex-wrap gap-2">
                {Object.entries(overview.by_category).map(
                  ([category, count]) => (
                    <span
                      key={category}
                      className="text-[11px] font-semibold tracking-wider text-vault-green bg-emerald-50 px-3 py-1.5 rounded-full"
                    >
                      {category}: {count}
                    </span>
                  )
                )}
              </div>
            )}
          </section>
        )}

        {/* Tabs and search */}
        <section className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => switchTab('students')}
                className={tabClass(tab === 'students')}
              >
                <Users size={14} />
                Students ({students.length})
              </button>

              <button
                onClick={() => switchTab('documents')}
                className={tabClass(tab === 'documents')}
              >
                <FileText size={14} />
                Documents ({overview?.total_resources ?? documents.length})
              </button>

              <button
                onClick={() => switchTab('reports')}
                className={tabClass(tab === 'reports')}
              >
                <Flag size={14} />
                Reports
                {openReportCount > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      tab === 'reports'
                        ? 'bg-white text-vault-green'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {openReportCount} open
                  </span>
                )}
              </button>

              <button
                onClick={() => switchTab('announce')}
                className={tabClass(tab === 'announce')}
              >
                <Megaphone size={14} />
                Announce
              </button>
            </div>

            {tab !== 'announce' && (
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder={searchPlaceholder}
                className="bg-gray-50 border border-gray-100 rounded-full px-4 py-2.5 text-xs w-full lg:w-72 outline-none focus:border-vault-green"
              />
            )}
          </div>

          {/* Students table */}
          {tab === 'students' && (
            <div className="border border-gray-100 rounded-2xl overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className={thClass}>Name</th>
                    <th className={thClass}>University</th>
                    <th className={thClass}>Course</th>
                    <th className={thClass}>Year</th>
                    <th className={thClass}>Joined</th>
                    <th className={thClass}>Uploads</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {visibleStudents.map((student) => (
                    <tr key={student.id}>
                      <td className={tdClass}>
                        {student.full_name ? (
                          <span className="font-medium">
                            {student.full_name}
                          </span>
                        ) : (
                          <span className="text-gray-400 italic">
                            No name set
                          </span>
                        )}
                      </td>
                      <td className={`${tdClass} text-gray-600`}>
                        {student.university ?? '—'}
                      </td>
                      <td className={`${tdClass} text-gray-600`}>
                        {student.course ?? '—'}
                      </td>
                      <td className={`${tdClass} text-gray-600`}>
                        {student.year_of_study
                          ? `Year ${student.year_of_study}`
                          : '—'}
                      </td>
                      <td className={`${tdClass} text-gray-600`}>
                        {formatDate(student.joined_at)}
                      </td>
                      <td className={`${tdClass} font-medium`}>
                        {student.upload_count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {visibleStudents.length === 0 && (
                <p className="text-center text-sm text-gray-400 py-10">
                  No students match your search.
                </p>
              )}
            </div>
          )}

          {/* Documents table */}
          {tab === 'documents' && (
            <>
              <div className="border border-gray-100 rounded-2xl overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className={thClass}>Title</th>
                      <th className={thClass}>Unit</th>
                      <th className={thClass}>Category</th>
                      <th className={thClass}>Uploaded by</th>
                      <th className={thClass}>Date</th>
                      <th className={thClass}>Size</th>
                      <th className={thClass} />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {visibleDocuments.map((doc) => (
                      <tr key={doc.id}>
                        <td
                          className={`${tdClass} font-medium max-w-[260px] truncate`}
                          title={doc.title}
                        >
                          {doc.title}
                        </td>
                        <td className={`${tdClass} text-gray-600`}>
                          {doc.unit}
                        </td>
                        <td className={tdClass}>
                          <span className="text-[10px] font-semibold tracking-wider text-vault-green bg-emerald-50 px-2.5 py-1 rounded-full">
                            {doc.category}
                          </span>
                        </td>
                        <td className={`${tdClass} text-gray-600`}>
                          {doc.uploaderName ?? (
                            <span className="text-gray-400 italic">
                              No name set
                            </span>
                          )}
                        </td>
                        <td className={`${tdClass} text-gray-600`}>
                          {doc.date}
                        </td>
                        <td className={`${tdClass} text-gray-600`}>
                          {doc.fileSize ? formatBytes(doc.fileSize) : '—'}
                        </td>
                        <td className={tdClass}>
                          <div className="flex gap-1.5 justify-end">
                            <button
                              onClick={() => run(openResource, doc)}
                              title="Open"
                              aria-label="Open document"
                              className="p-2 rounded-lg border border-gray-200 text-gray-500 hover:border-vault-green hover:text-vault-green transition"
                            >
                              <ExternalLink size={14} />
                            </button>
                            <button
                              onClick={() => run(downloadResource, doc)}
                              title="Download"
                              aria-label="Download document"
                              className="p-2 rounded-lg bg-vault-green text-white hover:bg-emerald-700 transition"
                            >
                              <Download size={14} />
                            </button>
                            <button
                              onClick={() => setPendingDelete(doc)}
                              title="Delete"
                              aria-label="Delete document"
                              className="p-2 rounded-lg border border-gray-200 text-gray-400 hover:border-red-300 hover:text-red-500 transition"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {visibleDocuments.length === 0 && (
                  <p className="text-center text-sm text-gray-400 py-10">
                    No documents match your search.
                  </p>
                )}
              </div>

              {documents.length >= DOCUMENT_LIMIT && (
                <p className="text-xs text-gray-400">
                  Showing the {DOCUMENT_LIMIT} most recent documents.
                </p>
              )}
            </>
          )}

          {/* Reports */}
          {tab === 'reports' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {(['OPEN', 'RESOLVED', 'DISMISSED', 'ALL'] as const).map(
                  (option) => (
                    <button
                      key={option}
                      onClick={() => setReportFilter(option)}
                      className={`rounded-full px-4 py-2 text-xs font-medium transition ${
                        reportFilter === option
                          ? 'bg-vault-black text-white'
                          : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                      }`}
                    >
                      {option === 'ALL'
                        ? 'All'
                        : option.charAt(0) + option.slice(1).toLowerCase()}
                    </button>
                  )
                )}
              </div>

              {visibleReports.length === 0 ? (
                <div className="text-center py-16 border border-dashed border-gray-200 rounded-2xl">
                  <Flag size={30} className="mx-auto text-gray-300 mb-3" />
                  <h3 className="font-semibold text-sm">No reports here</h3>
                  <p className="text-xs text-gray-400 mt-2">
                    {reportFilter === 'OPEN'
                      ? 'Nothing is waiting for review.'
                      : 'No reports match this filter.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {visibleReports.map((report) => (
                    <article
                      key={report.id}
                      className="border border-gray-100 rounded-2xl p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-semibold tracking-wider text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full">
                            {REASON_LABELS[report.reason] ?? report.reason}
                          </span>
                          <span
                            className={`text-[10px] font-semibold tracking-wider px-2.5 py-1 rounded-full ${STATUS_STYLES[report.status]}`}
                          >
                            {report.status}
                          </span>
                        </div>

                        <span className="text-xs text-gray-400">
                          {formatDate(report.createdAt)}
                        </span>
                      </div>

                      {report.resource ? (
                        <div>
                          <h3 className="font-semibold text-sm">
                            {report.resource.title}
                          </h3>
                          <p className="text-xs text-gray-500 mt-1">
                            {report.resource.unit} · {report.resource.category}{' '}
                            · uploaded by{' '}
                            {report.resource.uploaderName ?? 'No name set'}
                          </p>
                        </div>
                      ) : (
                        <p className="text-sm text-gray-400">
                          This resource no longer exists.
                        </p>
                      )}

                      {report.description && (
                        <p className="text-sm text-gray-600 bg-gray-50 rounded-xl p-3 whitespace-pre-wrap">
                          {report.description}
                        </p>
                      )}

                      <p className="text-xs text-gray-400">
                        Reported by {report.reporterName ?? 'No name set'}
                      </p>

                      <div className="flex flex-wrap gap-2 pt-1">
                        {report.resource && (
                          <button
                            onClick={() =>
                              run(openResource, report.resource as Resource)
                            }
                            className="flex items-center gap-1.5 text-xs font-medium rounded-lg border border-gray-200 px-3 py-2 hover:border-vault-green hover:text-vault-green transition"
                          >
                            <ExternalLink size={14} />
                            Open file
                          </button>
                        )}

                        {report.status === 'OPEN' ? (
                          <>
                            <button
                              onClick={() =>
                                updateReportStatus(report, 'RESOLVED')
                              }
                              className="text-xs font-medium rounded-lg bg-vault-green text-white px-3 py-2 hover:bg-emerald-700 transition"
                            >
                              Mark resolved
                            </button>
                            <button
                              onClick={() =>
                                updateReportStatus(report, 'DISMISSED')
                              }
                              className="text-xs font-medium rounded-lg border border-gray-200 px-3 py-2 hover:bg-gray-50 transition"
                            >
                              Dismiss
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => updateReportStatus(report, 'OPEN')}
                            className="text-xs font-medium rounded-lg border border-gray-200 px-3 py-2 hover:bg-gray-50 transition"
                          >
                            Reopen
                          </button>
                        )}

                        {report.resource && (
                          <button
                            onClick={() =>
                              setPendingDelete(report.resource as Resource)
                            }
                            className="flex items-center gap-1.5 text-xs font-medium rounded-lg border border-red-200 text-red-600 px-3 py-2 hover:bg-red-50 transition sm:ml-auto"
                          >
                            <Trash2 size={14} />
                            Delete resource
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {reports.length >= REPORT_LIMIT && (
                <p className="text-xs text-gray-400">
                  Showing the {REPORT_LIMIT} most recent reports.
                </p>
              )}
            </div>
          )}

          {tab === 'announce' && <AnnouncementForm />}
        </section>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this resource?"
        message={`"${pendingDelete?.title ?? ''}" will be permanently removed for everyone, along with its bookmarks and any reports about it. This can't be undone.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}

export default AdminPage