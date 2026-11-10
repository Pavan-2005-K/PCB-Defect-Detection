import { useEffect, useState } from 'react'
import {
  RefreshCw,
  ClipboardList,
  AlertTriangle,
  Activity,
  TrendingUp,
} from 'lucide-react'
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts'

import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

const DEFECT_TYPES = [
  'mouse_bite',
  'spur',
  'missing_hole',
  'short',
  'open_circuit',
  'spurious_copper',
]

const CHART_COLORS = [
  '#06b6d4',
  '#8b5cf6',
  '#f59e0b',
  '#ef4444',
  '#10b981',
  '#ec4899',
]

export default function InspectionAnalytics() {
  const { user } = useAuth()

  const [inspections, setInspections] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function fetchAnalytics() {
    if (!user?.id) {
      setInspections([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const { data, error: queryError } = await supabase
        .from('inspections')
        .select('id, created_at, total_defects, defect_counts')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (queryError) throw queryError

      setInspections(data || [])
    } catch (err) {
      console.error('Analytics error:', err)
      setError(err.message || 'Unable to load analytics.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAnalytics()
  }, [user?.id])

  const totalInspections = inspections.length

  const totalDefects = inspections.reduce(
    (sum, item) => sum + (Number(item.total_defects) || 0),
    0
  )

  const averageDefects =
    totalInspections > 0
      ? (totalDefects / totalInspections).toFixed(1)
      : '0.0'

  const defectDistribution = DEFECT_TYPES.map((type) => {
    const count = inspections.reduce((sum, inspection) => {
      return sum + (Number(inspection.defect_counts?.[type]) || 0)
    }, 0)

    return {
      name: type.replaceAll('_', ' '),
      count,
    }
  }).filter((item) => item.count > 0)

  const lastSevenDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - (6 - index))

    const nextDate = new Date(date)
    nextDate.setDate(nextDate.getDate() + 1)

    const count = inspections.filter((inspection) => {
      const createdAt = new Date(inspection.created_at)
      return createdAt >= date && createdAt < nextDate
    }).length

    return {
      date: date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      }),
      inspections: count,
    }
  })

  const statCards = [
    {
      title: 'Total Inspections',
      value: totalInspections,
      icon: ClipboardList,
      color: 'text-cyan-400',
      background: 'bg-cyan-500/10',
    },
    {
      title: 'Total Defects',
      value: totalDefects,
      icon: AlertTriangle,
      color: 'text-red-400',
      background: 'bg-red-500/10',
    },
    {
      title: 'Average Defects',
      value: averageDefects,
      icon: Activity,
      color: 'text-purple-400',
      background: 'bg-purple-500/10',
    },
    {
      title: 'Defect Classes',
      value: defectDistribution.length,
      icon: TrendingUp,
      color: 'text-emerald-400',
      background: 'bg-emerald-500/10',
    },
  ]

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center gap-3 text-slate-300">
        <RefreshCw className="animate-spin" size={22} />
        Loading analytics...
      </div>
    )
  }

  return (
    <section className="space-y-6 text-white">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">
            Inspection Analytics
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Overview of your PCB inspection performance.
          </p>
        </div>

        <button
          onClick={fetchAnalytics}
          className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:bg-slate-800"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-red-300">
          {error}
        </div>
      )}

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon

          return (
            <div
              key={card.title}
              className="rounded-xl border border-slate-700 bg-slate-900 p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-400">{card.title}</p>

                <div className={`rounded-lg p-2 ${card.background}`}>
                  <Icon className={card.color} size={20} />
                </div>
              </div>

              <p className="mt-4 text-3xl font-bold text-white">
                {card.value}
              </p>
            </div>
          )
        })}
      </div>

      {/* Charts */}
      <div className="grid gap-5 xl:grid-cols-2">
        {/* Defect Distribution */}
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-5">
          <h3 className="text-lg font-semibold text-white">
            Defect Distribution
          </h3>

          <p className="mt-1 text-sm text-slate-400">
            Total defects by defect class.
          </p>

          {defectDistribution.length > 0 ? (
            <>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={defectDistribution}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={90}
                      label
                    >
                      {defectDistribution.map((item, index) => (
                        <Cell
                          key={item.name}
                          fill={CHART_COLORS[index % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>

                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#fff',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3">
                {defectDistribution.map((item, index) => (
                  <div key={item.name} className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{
                        backgroundColor:
                          CHART_COLORS[index % CHART_COLORS.length],
                      }}
                    />

                    <span className="text-xs capitalize text-slate-300">
                      {item.name}: {item.count}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="py-20 text-center text-sm text-slate-500">
              No defect data available yet.
            </p>
          )}
        </div>

        {/* Inspection Trends */}
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-5">
          <h3 className="text-lg font-semibold text-white">
            Inspection Trends
          </h3>

          <p className="mt-1 text-sm text-slate-400">
            Inspections performed over the last seven days.
          </p>

          <div className="mt-6 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lastSevenDays}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#334155"
                />

                <XAxis
                  dataKey="date"
                  stroke="#94a3b8"
                  tick={{ fontSize: 12 }}
                />

                <YAxis
                  allowDecimals={false}
                  stroke="#94a3b8"
                  tick={{ fontSize: 12 }}
                />

                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#fff',
                  }}
                />

                <Bar
                  dataKey="inspections"
                  fill="#06b6d4"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Inspections */}
      <div className="rounded-xl border border-slate-700 bg-slate-900 p-5">
        <h3 className="text-lg font-semibold text-white">
          Recent Inspections
        </h3>

        <p className="mt-1 text-sm text-slate-400">
          Your five most recent PCB inspections.
        </p>

        {inspections.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[500px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-700 text-slate-400">
                  <th className="px-3 py-3 font-medium">Date</th>
                  <th className="px-3 py-3 font-medium">Total Defects</th>
                  <th className="px-3 py-3 font-medium">Defect Classes</th>
                </tr>
              </thead>

              <tbody>
                {inspections.slice(0, 5).map((inspection) => {
                  const classCount = Object.values(
                    inspection.defect_counts || {}
                  ).filter((count) => Number(count) > 0).length

                  return (
                    <tr
                      key={inspection.id}
                      className="border-b border-slate-800 text-slate-300 last:border-0"
                    >
                      <td className="px-3 py-3">
                        {new Date(inspection.created_at).toLocaleString()}
                      </td>

                      <td className="px-3 py-3 font-semibold text-white">
                        {inspection.total_defects ?? 0}
                      </td>

                      <td className="px-3 py-3">
                        {classCount}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-slate-500">
            No inspections have been saved yet.
          </p>
        )}
      </div>
    </section>
  )
}