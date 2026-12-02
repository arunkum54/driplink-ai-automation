/**
 * src/app/admin/layout.tsx
 *
 * Empty layout wrapper for admin routes.
 * This prevents the customer DashboardLayout from wrapping admin pages.
 * Admin pages use their own AdminLayout component with separate JWT auth.
 *
 * Place at: src/app/admin/layout.tsx
 */
export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
