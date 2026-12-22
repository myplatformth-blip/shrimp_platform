// Turns unexpected errors into a JSON answer instead of Cloudflare's error page,
// so the shop can show a friendly message and the cause is visible while setting up.
export async function onRequest(context) {
  try {
    if (!context.env.DB) {
      return Response.json({ error: 'Database not connected: add the D1 binding named DB.' }, { status: 503 });
    }
    return await context.next();
  } catch (err) {
    console.error(err);
    const msg = String(err && err.message || err);
    const hint = /no such table/i.test(msg) ? ' Run db/schema.sql and db/seed.sql in the D1 console.' : '';
    return Response.json({ error: 'Server error: ' + msg + hint }, { status: 500 });
  }
}
