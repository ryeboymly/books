async function main() {
  console.log('[init] AI Chat Assistant - Production mode');
  const apiKey = process.env.AIGATE_API_KEY || process.env.CATL_LLM_KEY;
  if (!apiKey) {
    console.warn('[init] Warning: AIGATE_API_KEY not set. Chat will return error until configured.');
  } else {
    console.log('[init] AIGATE_API_KEY detected, length:', apiKey.length);
  }
  console.log('[init] AI Gateway base URL:', process.env.AIGATE_BASE_URL || 'https://aigate.catl.com/v1');
  console.log('[init] Initialization complete.');
}
main().catch((err) => { console.error('[init] Fatal error:', err); process.exit(1); });
