// GET /api/admin/summary : numbers for the top of the admin page
import { json } from '../../_lib/shop.js';

export async function onRequestGet({ env }) {
  const [open, month, fb, recent] = await env.DB.batch([
    env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE status IN ('new','confirmed','ready')"),
    env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(total), 0) AS revenue FROM orders WHERE status = 'picked_up' AND created_at >= date('now', 'start of month')"),
    env.DB.prepare('SELECT COUNT(*) AS n, AVG(rating) AS avg, SUM(CASE WHEN all_alive = 0 THEN 1 ELSE 0 END) AS losses FROM feedback'),
    env.DB.prepare(`SELECT f.*, o.name, o.product_name, o.qty FROM feedback f JOIN orders o ON o.id = f.order_id
                    ORDER BY f.created_at DESC LIMIT 20`)
  ]);
  return json({
    openOrders: open.results[0].n,
    monthPickedUp: month.results[0].n,
    monthRevenue: month.results[0].revenue,
    feedbackCount: fb.results[0].n,
    avgRating: fb.results[0].avg,
    lossReports: fb.results[0].losses || 0,
    recentFeedback: recent.results,
    pickupAddress: env.PICKUP_ADDRESS || ''
  });
}
