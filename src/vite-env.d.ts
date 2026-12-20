/// <reference types="vite/client" />

interface ImportMetaEnv
{
    /** PostHog's project key (M17 step 5; `phc_…`, public: it can only send events). Set in the Vercel project's
     *  Production variables; without it a production build sends no statistics. */
    readonly VITE_POSTHOG_KEY?: string;
}
