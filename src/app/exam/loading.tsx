export default function Loading() {
  return (
    <div className="grid h-dvh place-items-center bg-[#eef0f3] text-slate-600">
      <div className="flex items-center gap-3">
        <span className="size-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" />
        Loading your test…
      </div>
    </div>
  );
}
