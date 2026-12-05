import { useAnalytics } from '@/hooks/useAnalytics';
import { Card, Spinner, EmptyState } from '@/components/ui';
import { BarChart3, TrendingUp, PieChart, Target } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart as RPieChart, Pie, Cell, LineChart,
  Line, Legend,
} from 'recharts';

const RATING_COLORS: Record<string, string> = {
  Again: '#ef4444',
  Hard: '#f97316',
  Good: '#22c55e',
  Easy: '#3b82f6',
};

const CHART_COLORS = {
  primary: '#6366f1',
  secondary: '#a5b4fc',
  muted: '#e0e7ff',
};

function SectionHeader({ title, icon: Icon }: { title: string; icon: React.ElementType }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <Icon className="h-4 w-4 text-accent-500" />
      <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</h2>
    </div>
  );
}

export function Analytics() {
  const { data, loading } = useAnalytics();

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!data) return null;

  const hasRevisions = data.ratingDistribution.some((r) => r.count > 0);

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">Analytics</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          Understand your retention and revision patterns
        </p>
      </div>

      {!hasRevisions ? (
        <EmptyState
          icon={<BarChart3 className="h-12 w-12" />}
          title="No revision data yet"
          description="Complete your first revision session to see analytics here."
        />
      ) : (
        <div className="space-y-6">
          {/* Revisions per day */}
          <Card className="p-5">
            <SectionHeader title="Revisions per day (last 30 days)" icon={BarChart3} />
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={data.revisionsPerDay} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: '#a1a1aa' }}
                  interval={4}
                />
                <YAxis tick={{ fontSize: 10, fill: '#a1a1aa' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '8px',
                    border: '1px solid #e4e4e7',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                  }}
                />
                <Bar dataKey="count" fill={CHART_COLORS.primary} radius={[3, 3, 0, 0]} name="Revisions" />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Rating distribution */}
            <Card className="p-5">
              <SectionHeader title="Recall rating distribution" icon={PieChart} />
              <div className="flex items-center gap-4">
                <ResponsiveContainer width="100%" height={160}>
                  <RPieChart>
                    <Pie
                      data={data.ratingDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={70}
                      paddingAngle={3}
                      dataKey="count"
                    >
                      {data.ratingDistribution.map((entry) => (
                        <Cell key={entry.rating} fill={RATING_COLORS[entry.rating] ?? '#6366f1'} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        fontSize: '12px',
                        borderRadius: '8px',
                        border: '1px solid #e4e4e7',
                      }}
                    />
                  </RPieChart>
                </ResponsiveContainer>
                <div className="space-y-2 text-sm">
                  {data.ratingDistribution.map((r) => (
                    <div key={r.rating} className="flex items-center gap-2">
                      <div
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: RATING_COLORS[r.rating] }}
                      />
                      <span className="text-zinc-600 dark:text-zinc-400">{r.rating}</span>
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100 ml-auto">{r.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            {/* Upcoming workload */}
            <Card className="p-5">
              <SectionHeader title="Upcoming workload (14 days)" icon={BarChart3} />
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={data.upcomingWorkload} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#a1a1aa' }} interval={2} />
                  <YAxis tick={{ fontSize: 10, fill: '#a1a1aa' }} allowDecimals={false} />
                  <Tooltip contentStyle={{ fontSize: '12px', borderRadius: '8px', border: '1px solid #e4e4e7' }} />
                  <Bar dataKey="count" fill={CHART_COLORS.secondary} radius={[3, 3, 0, 0]} name="Due" />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>

          {/* Retention rate over time */}
          {data.retentionOverTime.length > 2 && (
            <Card className="p-5">
              <SectionHeader title="Recall success rate over time (Good + Easy %)" icon={TrendingUp} />
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={data.retentionOverTime} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#a1a1aa' }} interval={3} />
                  <YAxis tick={{ fontSize: 10, fill: '#a1a1aa' }} domain={[0, 100]} unit="%" />
                  <Tooltip
                    contentStyle={{ fontSize: '12px', borderRadius: '8px', border: '1px solid #e4e4e7' }}
                    formatter={(v) => [`${v}%`, 'Success rate']}
                  />
                  <Line
                    type="monotone"
                    dataKey="rate"
                    stroke={CHART_COLORS.primary}
                    strokeWidth={2}
                    dot={{ r: 3, fill: CHART_COLORS.primary }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          )}

          {/* Hardest topics */}
          {data.hardestTopics.length > 0 && (
            <Card className="p-5">
              <SectionHeader title="Hardest topics (highest 'Again' rate)" icon={Target} />
              <div className="space-y-3">
                {data.hardestTopics.map((topic, i) => (
                  <div key={i} className="flex items-center gap-4">
                    <span className="text-xs text-zinc-400 w-5 shrink-0">{i + 1}.</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {topic.title}
                        </p>
                        <span className="text-sm font-bold text-red-500 shrink-0">
                          {topic.againRate}%
                        </span>
                      </div>
                      <div className="h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-red-400 rounded-full transition-all duration-500"
                          style={{ width: `${topic.againRate}%` }}
                        />
                      </div>
                    </div>
                    <span className="text-xs text-zinc-400 shrink-0">{topic.totalRevisions}×</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
