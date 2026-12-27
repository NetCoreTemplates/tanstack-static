import React, { useEffect } from 'react'
import { useNavigate, useLocation } from '@tanstack/react-router'
import { useAuth, Loading } from '@servicestack/react'
import { client, Routes, isServerRoute, useAppReady } from './gateway'
import { Authenticate } from '@/lib/dtos'

export const Redirecting = () => {
    return <Loading className="py-2 pl-4">redirecting ...</Loading>
}

type ValidateAuthProps = {
    role?: string
    permission?: string
    redirectTo?: string
}
export function ValidateAuth<TOriginalProps extends object>(Component: React.FC<TOriginalProps>, validateProps?: ValidateAuthProps) {
    const { role, permission, redirectTo } = validateProps ?? {}
    const ValidatedComponent: React.FC<TOriginalProps> = (props) => {
        const navigate = useNavigate()
        const location = useLocation()
        const ready = useAppReady()
        const authProps = useAuth()
        const { user, isAuthenticated, hasRole } = authProps

        const target = redirectTo ?? location.pathname

        const shouldRedirect = () =>
            !isAuthenticated
                ? Routes.signin(target)
                : role && !hasRole(role)
                  ? Routes.forbidden()
                  : permission && !hasRole(permission)
                    ? Routes.forbidden()
                    : null

        useEffect(() => {
            // Auth state isn't known until init() has run in the browser
            if (!ready) return
            const goTo = shouldRedirect()
            if (goTo) {
                if (isServerRoute(goTo)) {
                    window.location.href = goTo
                } else {
                    void navigate({ to: goTo, replace: true })
                }
            }
        }, [ready, user])

        if (!ready) {
            return <Loading className="py-2 pl-4" />
        }

        if (shouldRedirect()) {
            return <Redirecting />
        }

        return <Component {...props} />
    }

    return ValidatedComponent
}

// appAuth is a hook, but keeps its name for compatibility with the other templates
export function appAuth() {
    // oxlint-disable-next-line react/rules-of-hooks
    const navigate = useNavigate()
    // oxlint-disable-next-line react/rules-of-hooks
    const authState = useAuth()
    async function revalidate() {
        try {
            const response = await client.post(new Authenticate())
            authState.signIn(response)
        } catch {
            authState.signOut()
        }
    }
    async function signOut(redirectTo?: string) {
        await client.post(new Authenticate({ provider: 'logout' }))
        authState.signOut()
        if (redirectTo) {
            await navigate({ to: redirectTo })
        }
    }
    return { ...authState, revalidate, signOut }
}
