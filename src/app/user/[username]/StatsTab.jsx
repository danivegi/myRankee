'use client';

// Estadísticas tab. Its own chunk (loaded with next/dynamic when the tab opens), so recharts isn't part of
// the profile's first load.
import { useState, useEffect, useSyncExternalStore } from 'react';
import { formatScore } from '@/lib/format-score';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
  AreaChart, Area,
} from 'recharts';
import StatsSkeleton from './StatsSkeleton';

const DESKTOP = '(min-width: 768px)';
function subscribeDesktop(onChange) {
  const mq = window.matchMedia(DESKTOP);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}
function readDesktop() {
  return window.matchMedia(DESKTOP).matches;
}

// ── Stats palette ─────────────────────────────────────────────────────────────

const PURPLE_SHADES = ['#A855F7', '#C084FC', '#9333EA', '#7E22CE', '#6B21A8'];
const TOOLTIP_STYLE = {
  backgroundColor: '#111111', border: '1px solid #1A1A1A',
  borderRadius: 8, color: '#FFFFFF', fontSize: 12,
};

// ── Stats sub-components ──────────────────────────────────────────────────────

function StatCard({ label, value, icon, small }) {
  return (
    <div className="flex flex-col gap-3 bg-[#111111] border border-[#1A1A1A] rounded-xl p-4">
      <p className="text-[#71717A] text-[11px] font-mono uppercase tracking-wide leading-none">{label}</p>
      <div className="flex items-center gap-1.5">
        {icon === 'star' && (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="#A855F7" stroke="#A855F7" strokeWidth="1.5">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        )}
        <p className={`${small ? 'text-xl font-bold' : 'text-4xl font-bold'} text-[#A855F7] leading-none`}>
          {value}
        </p>
      </div>
    </div>
  );
}

function ChartCard({ title, subtitle, children }) {
  return (
    <div className="bg-[#111111] border border-[#1A1A1A] rounded-xl p-5 flex flex-col gap-4">
      <div>
        <p className="text-white font-bold text-base leading-snug">{title}</p>
        {subtitle && <p className="text-[#71717A] text-xs mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export default function StatsTab({ username, displayUsername, isOwner }) {
  const [stats,     setStats]     = useState(null);
  const [loading,   setLoading]   = useState(true);
  const [mounted,   setMounted]   = useState(false);
  const isDesktop = useSyncExternalStore(subscribeDesktop, readDesktop, () => true);

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    fetch(`/api/users/${username}/stats`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setStats(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [username]);

  if (loading) return <StatsSkeleton />;

  if (!stats || stats.empty) {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#3F3F46" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/>
          <line x1="6"  y1="20" x2="6"  y2="14"/>
        </svg>
        <div className="flex flex-col gap-1">
          <p className="text-white text-sm font-medium">
            {isOwner ? 'Puntúa algunos juegos para ver tus estadísticas' : `@${displayUsername ?? username} aún no tiene estadísticas`}
          </p>
          {isOwner && (
            <p className="text-[#71717A] text-sm">
              Las estadísticas aparecerán automáticamente cuando puntúes juegos
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 pb-10">

      {/* ── Summary cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Juegos puntuados"   value={stats.totalRated}          />
        <StatCard label="Puntuación media"    value={formatScore(stats.avgScore)}  icon="star" />
        <StatCard label="Género favorito"     value={stats.topGenre    ?? '—'} small />
        <StatCard label="Plataforma favorita" value={stats.topPlatform ?? '—'} small />
      </div>

      {/* ── Row 1: distribution + genres donut ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        <ChartCard title="Distribución de puntuaciones" subtitle="Cuántos juegos has puntuado en cada franja">
          {mounted && (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={stats.distribution} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1A1A1A" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#71717A', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#71717A', fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(168,85,247,0.08)' }} />
                <Bar dataKey="count" name="Juegos" fill="#A855F7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {stats.topGenres.length > 0 ? (
          <ChartCard title="Géneros más jugados" subtitle="Top 5 géneros por número de juegos valorados">
            {mounted && (
              <div className="flex flex-col gap-3">
                {/* Chart — Legend removed from SVG so cy="50%" = exact container midpoint */}
                <div className="relative">
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                      <Pie
                        data={stats.topGenres}
                        cx="50%" cy="50%"
                        innerRadius={isDesktop ? 52 : '42%'}
                        outerRadius={isDesktop ? 80 : '60%'}
                        dataKey="count" nameKey="name"
                        paddingAngle={3}
                      >
                        {stats.topGenres.map((_, i) => <Cell key={i} fill={PURPLE_SHADES[i]} />)}
                      </Pie>
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                    </PieChart>
                  </ResponsiveContainer>
                  {/* HTML overlay: top-1/2 = 110px = cy of the ring (50% of 220px container) */}
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
                    <p className="text-white text-2xl font-bold leading-none">{stats.totalRated}</p>
                    <p className="text-[#71717A] text-[10px] mt-0.5">juegos</p>
                  </div>
                </div>
                {/* Legend rendered as HTML so it doesn't displace the pie center inside the SVG */}
                <div className="flex flex-wrap justify-center gap-x-4 gap-y-1">
                  {stats.topGenres.map((entry, i) => (
                    <div key={entry.name} className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: PURPLE_SHADES[i] }} />
                      <span style={{ color: '#A0A0A0', fontSize: 11 }}>{entry.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </ChartCard>
        ) : (
          <ChartCard title="Géneros más jugados" subtitle="No hay suficientes datos aún">
            <div className="flex items-center justify-center h-48">
              <p className="text-[#3F3F46] text-sm">Sin datos</p>
            </div>
          </ChartCard>
        )}

      </div>

      {/* ── Row 2: platforms + activity ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {stats.topPlatforms.length > 0 ? (
          <ChartCard title="Plataformas favoritas" subtitle="Top 5 plataformas por juegos valorados">
            {mounted && (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={stats.topPlatforms} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1A1A1A" horizontal={false} />
                  <XAxis type="number" tick={{ fill: '#71717A', fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <YAxis type="category" dataKey="name" tick={{ fill: '#FFFFFF', fontSize: 10 }} axisLine={false} tickLine={false} width={72} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(168,85,247,0.08)' }} />
                  <Bar dataKey="count" name="Juegos" fill="#A855F7" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        ) : (
          <ChartCard title="Plataformas favoritas" subtitle="No hay suficientes datos aún">
            <div className="flex items-center justify-center h-48">
              <p className="text-[#3F3F46] text-sm">Sin datos</p>
            </div>
          </ChartCard>
        )}

        <ChartCard title="Actividad por año" subtitle="Juegos valorados en los últimos 5 años">
          {mounted && (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={stats.perYear} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#A855F7" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#A855F7" stopOpacity={0}    />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1A1A1A" vertical={false} />
                <XAxis dataKey="year" tick={{ fill: '#71717A', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#71717A', fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ stroke: '#A855F7', strokeWidth: 1, strokeDasharray: '4 4' }} />
                <Area
                  type="monotone" dataKey="count" name="Juegos"
                  stroke="#A855F7" strokeWidth={2}
                  fill="url(#areaGrad)"
                  dot={{ fill: '#A855F7', strokeWidth: 0, r: 4 }}
                  activeDot={{ fill: '#C084FC', strokeWidth: 0, r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

      </div>
    </div>
  );
}
