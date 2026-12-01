/** Placeholder of the Estadísticas tab (also shown while its chart chunk loads). */
export default function StatsSkeleton() {
  return (
    <div className="flex flex-col gap-5 pb-10 animate-pulse">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-xl bg-[#111111]" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="h-64 rounded-xl bg-[#111111]" />
        <div className="h-64 rounded-xl bg-[#111111]" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="h-56 rounded-xl bg-[#111111]" />
        <div className="h-56 rounded-xl bg-[#111111]" />
      </div>
    </div>
  );
}
