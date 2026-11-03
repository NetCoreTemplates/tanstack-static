import { createFileRoute, redirect } from '@tanstack/react-router'

// Only exists to generate `_shell.html`, the fallback page .NET serves for any route that wasn't prerendered
// (see `spa.maskPath` in vite.config.ts and `MapFallbackToFile("_shell.html")` in Program.cs).
// The shell is rendered from the root route only, so this route's content is never included.
// Without it the shell would be generated from `/` and replace the prerendered index.html.
export const Route = createFileRoute('/spa-shell')({
    beforeLoad: () => {
        throw redirect({ to: '/' })
    },
})
