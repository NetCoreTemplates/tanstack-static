import { createFileRoute } from '@tanstack/react-router'
import NotFound from '@/components/NotFound'

// Catch-all for unknown paths. .NET serves _shell.html for them, so matching a route here (instead of
// TanStack's notFound handling) lets the shell hydrate cleanly before rendering the 404 page.
export const Route = createFileRoute('/$')({
    head: () => ({ meta: [{ title: 'Not Found' }] }),
    component: NotFound,
})
