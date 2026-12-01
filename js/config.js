/* Supabase connection for the browser. Only the publishable key belongs here: it is safe to ship,
   because anonymous visitors can read and call nothing (docs/backend-v1.md, section 3).
   Never put the service-role key or the database password in this file. */
window.MS = window.MS || {};
MS.CONFIG = {
  supabaseUrl: 'https://tjmgdptsiqpuqwwncklt.supabase.co',
  supabaseKey: 'sb_publishable_Vu5zl7EQm0nmEPxcjoAfqw_RuBgDsBw',
  society: 'vv'
};
