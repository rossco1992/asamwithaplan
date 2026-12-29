/**
 * Opt-in browser preview. Only true when the app is started or built with
 * EXPO_PUBLIC_DEMO_MODE=1 (see `pnpm demo` / `pnpm build:demo`). Production
 * and PWA builds never set this, so Clerk and the real API stay unchanged.
 */
export const isDemoMode = process.env.EXPO_PUBLIC_DEMO_MODE === '1';
