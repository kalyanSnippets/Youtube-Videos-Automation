/**
 * Start of the error saved when Instagram's spam limit stopped a reply. Those tries never count
 * against the retry limit: the reply itself was fine, Instagram only wanted us to wait.
 */
export const RATE_LIMIT_NOTE = "Instagram's spam limit";

/** Gap between Instagram DMs when sending a batch, so the account never looks like a spam bot. */
export const INSTAGRAM_GAP_MS = 20_000;
