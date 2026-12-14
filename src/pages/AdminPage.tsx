import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Download,
  ExternalLink,
  FileText,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import {
  mapResourcesWithUploaders,
  type ResourceRow,
} from '../lib/mapResource'
import { openResource, downloadResource } from '../lib/files'
import { useToast } from '../lib/toast'
import type { Resource } from '../types/resource'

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

type Status = 'checking' | 'denied' | 'ready'
type Tab = 'students' | 'documents'

const DOCUMENT_LIMIT = 100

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
  const [status, setStatus] = useState<Status>('checking')
  const [overview, setOverview] = useState<Overview | null>(null)
  const [students, setStudents] = useState<StudentRow[]>([])
  const [documents, setDocuments] = useState<Resource[]>([])
  const [tab, setTab] = useState<Tab>('students')
  const [filter, setFilter] = useState('')
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      // The database decides who is an admin, not this page
      const { data: isAdmin, error: adminError } =
        await supabase.rpc('is_admin')

      if (cancelled) return

      if (adminError || isAdmin !== true) {
        setStatus('denied')
        return
      }

      const [overviewRes, studentsRes, docsRes] = await Promise.all([
        supabase.rpc('admin_overview'),
        supabase.rpc('admin_list_students'),
        supabase
          .from('resources')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(DOCUMENT_LIMIT),
      ])

      if (cancelled) return

      if (overviewRes.error || studentsRes.error || docsRes.error) {
        console.error(
          'Admin load errors:',
          overviewRes.error?.message,
          studentsRes.error?.message,
          docsRes.error?.message
        )
        setLoadError('Some admin data could not be loaded.')
      }

      if (overviewRes.data) setOverview(overviewRes.data as Overview)
      if (studentsRes.data) setStudents(studentsRes.data as StudentRow[])

      if (docsRes.data) {
        const mapped = await mapResourcesWithUploaders(
          docsRes.data as ResourceRow[]
        )
        if (cancelled) return
        setDocuments(mapped)
      }

      setStatus('ready')
    }

    load()

    return () => {
      cancelled = true
    }
  }, [])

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

  if (status === 'checking') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500 text-sm">Loading...</p>
      </div>
    )
  }

  if (status === 'denied') {
    return <NotFound />
  }

  const term = filter.trim().toLowerCase()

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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setTab('students')
                  setFilter('')
                }}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition ${
                  tab === 'students'
                    ? 'bg-vault-green text-white'
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                }`}
              >
                <Users size={14} />
                Students ({students.length})
              </button>

              <button
                onClick={() => {
                  setTab('documents')
                  setFilter('')
                }}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition ${
                  tab === 'documents'
                    ? 'bg-vault-green text-white'
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                }`}
              >
                <FileText size={14} />
                Documents ({overview?.total_resources ?? documents.length})
              </button>
            </div>

            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={
                tab === 'students'
                  ? 'Search name, university, course...'
                  : 'Search title, unit, uploader...'
              }
              className="bg-gray-50 border border-gray-100 rounded-full px-4 py-2.5 text-xs w-full sm:w-72 outline-none focus:border-vault-green"
            />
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
        </section>
      </div>
    </div>
  )
}

export default AdminPage