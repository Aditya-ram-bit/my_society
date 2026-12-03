/* Supabase connection for the browser. Only the publishable key belongs here: it is safe to ship,
   because anonymous visitors can read and call nothing (docs/backend-v1.md, section 3).
   Never put the service-role key or the database password in this file. */
window.MS = window.MS || {};
MS.CONFIG = {
  supabaseUrl: 'https://tjmgdptsiqpuqwwncklt.supabase.co',
  supabaseKey: 'sb_publishable_Vu5zl7EQm0nmEPxcjoAfqw_RuBgDsBw',
  society: 'vv',
  // Addresses where fingerprints (passkeys) work: must match the site ID in Supabase, Authentication, Passkeys.
  // Any other address shows a plain note instead of a failing prompt. Since 3 Dec 2026 the site ID is the shared
  // link (scripts/share.ps1), so fingerprints work there on any phone or laptop and not at localhost. After the
  // demo, set the site ID back to localhost (origins http://localhost:8765 to 8768) and this to ['localhost'].
  passkeyHosts: ['carol-mirror-solving-vhs.trycloudflare.com']
};
