/**
 * Where the site runs. On Netlify each request is stopped after about 10 seconds, so batch jobs
 * do a little per minute; on a server of our own (the Hostinger VPS) they can do much more.
 */
export const onNetlify = Boolean(process.env.NETLIFY || process.env.SITE_ID || process.env.DEPLOY_ID);

/** How much one scheduled comment-bot run may do. */
export const COMMENT_RUN = onNetlify ? { timeBudgetMs: 5_000, maxComments: 3, instagramRetries: 2 } : { timeBudgetMs: 45_000, maxComments: 20, instagramRetries: 10 };
