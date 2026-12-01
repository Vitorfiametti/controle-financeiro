export default function Loading() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-slate-50/90 backdrop-blur-sm">
      <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-slate-200 border-t-brand-600"></div>
      <p className="text-sm font-medium text-slate-500">Carregando...</p>
    </div>
  );
}
