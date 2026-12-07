import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CheckCircle2, Hourglass, MessageSquareWarning, Package, Users } from 'lucide-react';
import { useAdminStats } from '@/hooks/queries';
import { ROLE_LABELS } from '@/lib/constants';
import { formatDate, titleCase } from '@/lib/utils';
import { Card, CardBody, CardHeader, ErrorState, SkeletonBlock, StatusBadge, Table } from '@/components/ui';
import { PageHeader, StatCard } from '@/components/common';

// Chart colours read the theme variables so the mono theme stays black and white
const css = (v, a = 1) => `rgb(var(--${v}) / ${a})`;
const PIE = ['accent', 'info', 'warning', 'fg-muted'];

export default function AdminDashboard() {
  const query = useAdminStats();
  if (query.isLoading) return <SkeletonBlock lines={12} />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  const s = query.data;

  const roleData = Object.entries(s.usersByRole).map(([role, value]) => ({ name: ROLE_LABELS[role], value }));
  const reqData = ['pending', 'accepted', 'in_progress', 'completed', 'rejected', 'cancelled'].map((k) => ({ name: titleCase(k), value: s.requestsByStatus[k] || 0 }));
  const lineData = s.donationsLast30Days.map((d) => ({ ...d, label: formatDate(d.date, 'd MMM') }));

  return (
    <>
      <PageHeader title="Admin dashboard" description="Platform activity at a glance." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total users" value={s.totalUsers} icon={Users} hint={`${s.usersByRole.donor} donors · ${s.usersByRole.recipient} NGOs · ${s.usersByRole.volunteer} volunteers`} />
        <StatCard label="Active donations" value={s.activeDonations} icon={Package} />
        <StatCard label="Completed redistributions" value={s.completedRedistributions} icon={CheckCircle2} />
        <StatCard label="Pending requests" value={s.pendingRequests} icon={Hourglass} />
        <StatCard label="Open complaints" value={s.openComplaints} icon={MessageSquareWarning} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Donations in the last 30 days" />
          <CardBody>
            <figure>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={lineData} margin={{ left: -20, right: 8 }}>
                    <CartesianGrid stroke={css('border')} strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: css('fg-muted') }} interval={4} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: css('fg-muted') }} />
                    <Tooltip contentStyle={{ background: css('surface'), border: `1px solid ${css('border')}`, color: css('fg') }} />
                    <Line type="monotone" dataKey="count" name="Donations" stroke={css('accent')} strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <figcaption className="sr-only">
                Donations per day: {lineData.filter((d) => d.count).map((d) => `${d.label}: ${d.count}`).join(', ') || 'none'}.
              </figcaption>
            </figure>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Users by role" />
          <CardBody>
            <figure>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={roleData} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80} paddingAngle={2} stroke={css('surface')}>
                      {roleData.map((_, i) => (
                        <Cell key={i} fill={css(PIE[i % PIE.length])} fillOpacity={1 - i * 0.15} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: css('surface'), border: `1px solid ${css('border')}`, color: css('fg') }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <figcaption className="sr-only">{roleData.map((r) => `${r.name}: ${r.value}`).join(', ')}</figcaption>
            </figure>
          </CardBody>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader title="Requests by status" />
          <CardBody>
            <figure>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reqData} margin={{ left: -20 }}>
                    <CartesianGrid stroke={css('border')} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: css('fg-muted') }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: css('fg-muted') }} />
                    <Tooltip cursor={{ fill: css('surface-muted') }} contentStyle={{ background: css('surface'), border: `1px solid ${css('border')}`, color: css('fg') }} />
                    <Bar dataKey="value" name="Requests" fill={css('accent')} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <figcaption className="sr-only">{reqData.map((r) => `${r.name}: ${r.value}`).join(', ')}</figcaption>
            </figure>
          </CardBody>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Recent donations" actions={<Link to="/admin/donations">Manage</Link>} />
          <CardBody>
            <Table
              caption="Recent donations"
              rows={s.recentDonations}
              columns={[
                { key: 'foodName', header: 'Food', primary: true },
                { key: 'donor', header: 'Donor', render: (d) => d.donor?.organizationName || d.donor?.name },
                { key: 'status', header: 'Status', render: (d) => <StatusBadge status={d.status} /> },
              ]}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Recent requests" actions={<Link to="/admin/requests">Manage</Link>} />
          <CardBody>
            <Table
              caption="Recent requests"
              rows={s.recentRequests}
              columns={[
                { key: 'food', header: 'Food', primary: true, render: (r) => r.donationId?.foodName },
                { key: 'ngo', header: 'NGO', render: (r) => r.recipientId?.organizationName || r.recipientId?.name },
                { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              ]}
            />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
