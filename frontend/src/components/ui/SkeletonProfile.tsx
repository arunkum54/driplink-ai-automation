export function SkeletonProfile() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-16 bg-[var(--surface-2)] rounded-[var(--radius)] border border-[var(--border)]" />
      <div className="h-10 bg-[var(--surface-2)] rounded-[var(--radius-sm)]" />
      <div className="h-10 bg-[var(--surface-2)] rounded-[var(--radius-sm)]" />
      <div className="h-10 bg-[var(--surface-2)] rounded-[var(--radius-sm)]" />
    </div>
  );
}