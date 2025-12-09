import React from 'react';
import { PackageItem } from '../types';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface StatsChartProps {
  items: PackageItem[];
}

const StatsChart: React.FC<StatsChartProps> = ({ items }) => {
  // Calculate completed packages per day for the last 7 days
  const data = React.useMemo(() => {
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return d.toISOString().split('T')[0];
    });

    const stats = last7Days.map(dateStr => {
      const count = items.filter(item =>
        item.status === 'completed' &&
        item.pickedUpAt &&
        new Date(item.pickedUpAt).toISOString().split('T')[0] === dateStr
      ).length;

      const dateObj = new Date(dateStr);
      return {
        name: `${dateObj.getMonth() + 1}/${dateObj.getDate()}`,
        count: count
      };
    });
    return stats;
  }, [items]);

  const totalPicked = items.filter(i => i.status === 'completed').length;
  const totalPending = items.filter(i => i.status === 'pending').length;

  return (
    <div className="p-4">
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm text-center">
          <div className="text-sm text-slate-500">待取件</div>
          <div className="text-3xl font-bold text-blue-600">{totalPending}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm text-center">
          <div className="text-sm text-slate-500">已取件</div>
          <div className="text-3xl font-bold text-green-600">{totalPicked}</div>
        </div>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm h-64 flex flex-col">
        <h3 className="text-sm font-semibold text-slate-700 mb-4">近7天取件记录</h3>
        <div className="flex-1 min-h-0 pb-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis hide />
              <Tooltip
                cursor={{ fill: '#f1f5f9' }}
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.count > 0 ? '#3b82f6' : '#e2e8f0'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default StatsChart;