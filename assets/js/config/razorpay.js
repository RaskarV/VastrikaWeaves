/* Public Razorpay settings for the storefront. Safe to commit: the Key ID is meant to be public.
 * NEVER put the Key Secret here - it lives only in Supabase secrets (see supabase/.env.example). */
window.VW_PAY = {
  keyId: 'rzp_test_XXXXXXXXXXXXXX', // same Key ID you set in supabase/.env; swap to rzp_live_* at launch
  functionsUrl: 'https://tqhgxxqmzkxeyvzjljep.supabase.co/functions/v1',
  brand: { name: 'Vastrika Weaves', description: 'Handloom silk sarees', color: '#C9A262', logo: 'assets/img/logo-192.png' },
};
