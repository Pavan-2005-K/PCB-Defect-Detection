import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  ClipboardList,
  RefreshCw,
  TrendingUp,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/useAuth'
import { DEFECT_TYPES, getDefectMeta } from '../constants/defects'
import DefectBadge from './DefectBadge'
import { AlertBanner, EmptyStatePanel, LoadingPanel } from './StatusStates'

export default function InspectionAnalytics() {
  const { user } = useAuth()
  const userId = user?.id

  const [inspections, setInspections] = useState([])
  const [anchorTimestamp, setAnchorTimestamp] = useState(() => Date.now())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadAnalytics = useCallback(async () => {
    if (!userId || !supabase) {
      return { records: [], errorMessage: '' }
    }

    try {
      const { data, error: queryError } = await supabase
        .from('inspections')
        .select('id, created_at, total_defects, defect_counts')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })

      if (queryError) throw queryError

      return { records: data || [], errorMessage: '' }
    } catch (err) {
      console.error('Analytics error:', err)
      return {
        records: [],
        errorMessage: err.message || 'Unable to load analytics.',
      }
    }
  }, [userId])

  useEffect(() => {
    let active = true

    async function run() {
      const { records, errorMessage } = await loadAnalytics()
      if (!active) return
      setInspections(records)
      setError(errorMessage)
      setAnchorTimestamp(Date.now())
      setLoading(false)
    }

    run()
    return () => {
      active = false
    }
  }, [loadAnalytics])

  async function handleRefresh() {
    setLoading(true)
    setError('')
    const { records, errorMessage } = await loadAnalytics()
    setInspections(records)
    setError(errorMessage)
    setAnchorTimestamp(Date.now())
    setLoading(false)
  }

  const totalInspections = inspections.length

  const totalDefects = useMemo(
    () =>
      inspections.reduce(
        (sum, item) => sum + (Number(item.total_defects) || 0),
        0
      ),
    [inspections]
  )

  const averageDefects =
    totalInspections > 0
      ? (totalDefects / totalInspections).toFixed(1)
      : '0.0'

  const defectDistribution = useMemo(
    () =>
      DEFECT_TYPES.map((type) => {
        const meta = getDefectMeta(type)
        const count = inspections.reduce((sum, inspection) => {
          return sum + (Number(inspection.defect_counts?.[type]) || 0)
        }, 0)

        return {
          key: type,
          name: meta.label,
          color: meta.colorHex,
          count,
        }
      }).filter((item) => item.count > 0),
    [inspections]
  )

  const lastSevenDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(anchorTimestamp)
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
  }, [inspections, anchorTimestamp])

  const statCards = [
    {
      title: 'Total Inspections',
      value: totalInspections,
      subtitle: 'Saved inspection runs',
      icon: ClipboardList,
      color: 'text-cyan-400',
      background: 'bg-cyan-500/10 border-cyan-500/25',
    },
    {
      title: 'Total Defects',
      value: totalDefects,
      subtitle: 'Cumulative detections',
      icon: AlertTriangle,
      color: 'text-red-400',
      background: 'bg-red-500/10 border-red-500/25',
    },
    {
      title: 'Average Defects',
      value: averageDefects,
      subtitle: 'Per inspection image',
      icon: Activity,
      color: 'text-amber-400',
      background: 'bg-amber-500/10 border-amber-500/25',
    },
    {
      title: 'Active Defect Classes',
      value: defectDistribution.length,
      subtitle: 'Out of 6 supported classes',
      icon: TrendingUp,
      color: 'text-emerald-400',
      background: 'bg-emerald-500/10 border-emerald-500/25',
    },
  ]

  if (loading) {
    return <LoadingPanel message="Aggregating inspection analytics..." />
  }

  return (
    <section className="space-y-6 text-slate-100" aria-labelledby="analytics-heading">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
            <BarChart3 size={14} aria-hidden="true" />
            <span>Quality Metrics & Trends</span>
          </div>
          <h2 id="analytics-heading" className="text-2xl font-bold tracking-tight text-white">
            Inspection Analytics
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Metrics derived from your saved PCB inspection records.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
        >
          <RefreshCw size={15} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Error */}
      {error && (
        <AlertBanner variant="error" title="Could not load analytics">
          {error}
        </AlertBanner>
      )}

      {/* Summary Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon

          return (
            <div
              key={card.title}
              className="rounded-xl border border-slate-800 bg-slate-900 p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-300">{card.title}</p>
                <div className={`rounded-lg border p-2 ${card.background}`}>
                  <Icon className={card.color} size={18} aria-hidden="true" />
                </div>
              </div>

              <p className="mt-3 font-mono text-3xl font-bold text-white">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-slate-500">{card.subtitle}</p>
            </div>
          )
        })}
      </div>

      {/* Charts */}
      <div className="grid gap-5 xl:grid-cols-2">
        {/* Defect Distribution */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="text-base font-semibold text-white sm:text-lg">
            Defect Distribution
          </h3>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Cumulative count and share across detected defect classes.
          </p>

          {defectDistribution.length > 0 ? (
            <>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={defectDistribution}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="46%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={2}
                      isAnimationActive={false}
                    >
                      {defectDistribution.map((item) => (
                        <Cell
                          key={item.key}
                          fill={item.color}
                          stroke="#0f172a"
                          strokeWidth={2}
                        />
                      ))}
                    </Pie>

                    <Tooltip
                      formatter={(value, name) => {
                        const pct =
                          totalDefects > 0
                            ? ((Number(value) / totalDefects) * 100).toFixed(1)
                            : '0.0'
                        return [`${value} (${pct}%)`, name]
                      }}
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#f1f5f9',
                        fontSize: '12px',
                      }}
                    />

                    <Legend
                      verticalAlign="bottom"
                      height={36}
                      wrapperStyle={{ fontSize: '12px', color: '#cbd5e1' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 grid gap-2 border-t border-slate-800 pt-4 sm:grid-cols-2">
                {defectDistribution.map((item) => {
                  const share =
                    totalDefects > 0
                      ? ((item.count / totalDefects) * 100).toFixed(1)
                      : '0.0'

                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2"
                    >
                      <DefectBadge defectKey={item.key} />
                      <span className="font-mono text-xs text-slate-200">
                        {item.count} <span className="text-slate-500">({share}%)</span>
                      </span>
                    </div>
                  )
                })}
              </div>
            </>
          ) : (
            <div className="mt-6">
              <EmptyStatePanel
                icon={BarChart3}
                title="No defect distribution data yet"
                description="Complete and save inspections with detected defects to populate this chart."
              />
            </div>
          )}
        </div>

        {/* 7-Day Inspection Trends */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="text-base font-semibold text-white sm:text-lg">
            Seven-Day Inspection Activity
          </h3>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Number of saved PCB inspections per day over the last 7 days.
          </p>

          <div className="mt-6 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={lastSevenDays}
                margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />

                <XAxis
                  dataKey="date"
                  stroke="#94a3b8"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickLine={false}
                />

                <YAxis
                  allowDecimals={false}
                  stroke="#94a3b8"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickLine={false}
                />

                <Tooltip
                  cursor={{ fill: 'rgba(6, 182, 212, 0.08)' }}
                  formatter={(value) => [value, 'Inspections']}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f1f5f9',
                    fontSize: '12px',
                  }}
                />

                <Legend
                  verticalAlign="bottom"
                  height={28}
                  wrapperStyle={{ fontSize: '12px', color: '#cbd5e1' }}
                />

                <Bar
                  name="Inspections"
                  dataKey="inspections"
                  fill="#06b6d4"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={44}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Inspections */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h3 className="text-base font-semibold text-white sm:text-lg">
          Recent Inspections
        </h3>
        <p className="mt-1 text-xs text-slate-400 sm:text-sm">
          Your five most recent saved PCB inspections.
        </p>

        {inspections.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/70 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-3.5 py-3 font-medium">Timestamp</th>
                  <th className="px-3.5 py-3 font-medium">Total Defects</th>
                  <th className="px-3.5 py-3 font-medium">Defect Classes Found</th>
                </tr>
              </thead>

              <tbody>
                {inspections.slice(0, 5).map((inspection) => {
                  const activeClasses = Object.entries(
                    inspection.defect_counts || {}
                  ).filter(([, count]) => Number(count) > 0)

                  return (
                    <tr
                      key={inspection.id}
                      className="border-b border-slate-800/80 text-slate-300 last:border-0"
                    >
                      <td className="px-3.5 py-3 text-xs sm:text-sm">
                        {new Date(inspection.created_at).toLocaleString()}
                      </td>

                      <td className="px-3.5 py-3 font-mono font-semibold text-white">
                        {inspection.total_defects ?? 0}
                      </td>

                      <td className="px-3.5 py-3">
                        {activeClasses.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {activeClasses.map(([key, count]) => (
                              <DefectBadge
                                key={key}
                                defectKey={key}
                                count={count}
                              />
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500">0 classes</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4">
            <EmptyStatePanel
              icon={ClipboardList}
              title="No inspections recorded yet"
              description="Run an inspection from the Dashboard to view recent activity."
            />
          </div>
        )}
      </div>
    </section>
  )
}
