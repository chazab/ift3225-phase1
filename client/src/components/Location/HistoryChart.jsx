import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend
} from 'recharts';
import EmptyState from '../UI/EmptyState';

function formatHour(isoString) {
  return new Date(isoString).toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' });
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <p className="tooltip-time">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} style={{ color: p.color }}>
          {p.name} : {p.value} dB
        </p>
      ))}
    </div>
  );
};

export default function HistoryChart({ slots }) {
  if (!slots || slots.length === 0) {
    return <EmptyState message="Aucune mesure sur les 3 dernières heures." />;
  }

  const data = slots.map((s) => ({
    time: formatHour(s.slotStart),
    moy: s.averageDb,
    min: s.minDb,
    max: s.maxDb
  }));

  return (
    <div className="chart-container">
      <ResponsiveContainer width="100%" height={250}>
        <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey="time" tick={{ fontSize: 12 }} />
          <YAxis domain={[20, 90]} unit=" dB" tick={{ fontSize: 12 }} width={55} />
          <Tooltip content={<CustomTooltip />} />
          <Legend />
          <ReferenceLine y={45} stroke="#22c55e" strokeDasharray="4 2" label={{ value: 'calme', fill: '#22c55e', fontSize: 11 }} />
          <ReferenceLine y={65} stroke="#ef4444" strokeDasharray="4 2" label={{ value: 'animé', fill: '#ef4444', fontSize: 11 }} />
          <Line type="monotone" dataKey="moy" name="Moyenne" stroke="#3b82f6" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="min" name="Min" stroke="#93c5fd" strokeWidth={1} dot={false} strokeDasharray="3 2" />
          <Line type="monotone" dataKey="max" name="Max" stroke="#1d4ed8" strokeWidth={1} dot={false} strokeDasharray="3 2" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
