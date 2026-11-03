/// <reference types="vite/client" />
import { forwardRef, useEffect, type ReactNode } from 'react'
import { createRootRoute, HeadContent, Link, Outlet, Scripts } from '@tanstack/react-router'
import { ClientContext, setLinkComponent } from '@servicestack/react'
import { client, init, isServerRoute } from '@/lib/gateway'
import NotFound from '@/components/NotFound'
import appCss from '@/styles/index.css?url'

// @servicestack/react components render links with this component, passing the path as `to`.
// /Identity/* pages are ASP.NET Core Razor Pages, so they need a full page load instead of a client navigation.
const AppLink = forwardRef<HTMLAnchorElement, { to: string } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>>(({ to, ...props }, ref) =>
    isServerRoute(to) ? <a ref={ref} href={to} {...props} /> : <Link ref={ref} to={to} {...props} />,
)
setLinkComponent(AppLink)

// Apply the saved or preferred color scheme before first paint, to avoid a flash on prerendered pages
const darkModeScript = `(function(){try{var t=localStorage.getItem('color-scheme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}})()`

export const Route = createRootRoute({
    head: () => ({
        meta: [{ charSet: 'utf-8' }, { name: 'viewport', content: 'width=device-width, initial-scale=1' }, { title: 'TanStack Start .NET' }],
        links: [
            { rel: 'stylesheet', href: appCss },
            { rel: 'icon', type: 'image/svg+xml', href: '/assets/img/logo.svg' },
        ],
    }),
    component: RootComponent,
    notFoundComponent: NotFound,
})

function RootComponent() {
    useEffect(() => {
        // Load metadata and the signed-in user once the prerendered page has hydrated
        void init()
    }, [])

    return (
        <RootDocument>
            <ClientContext.Provider value={client}>
                <Outlet />
            </ClientContext.Provider>
        </RootDocument>
    )
}

function RootDocument({ children }: { children: ReactNode }) {
    return (
        // The dark class is added by darkModeScript before React hydrates
        <html lang="en" suppressHydrationWarning>
            <head>
                <script dangerouslySetInnerHTML={{ __html: darkModeScript }} />
                <HeadContent />
            </head>
            <body className="bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 transition-colors">
                {children}
                <Scripts />
            </body>
        </html>
    )
}
