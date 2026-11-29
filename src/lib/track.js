/**
 * REFINER × THE MERCHANT — engagement events
 * Appends to public.engagement_events (REFINER Phase 0 schema).
 * Best-effort by design: analytics must never break a scan, save or close-out.
 */

import { supabase, isSupabaseConfigured } from './supabaseClient'

/**
 * engagement_events.shop_id and .product_id are uuid columns: a demo id or a
 * bad paste would reject the whole insert, so anything not a uuid becomes null.
 */
function uuid(value) {
  const text = typeof value === 'string' ? value.trim() : ''
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(text) ? text : null
}

/**
 * One deployment serves one shop, so every event it records carries that shop's
 * id. Set VITE_SHOP_ID to the shop uuid; without it events keep shop_id null.
 */
const SHOP_ID = uuid(import.meta.env.VITE_SHOP_ID)

/** The id columns of an event row, normalised in one place. */
export function trackingIds({ productId = null, shopId = SHOP_ID } = {}) {
  return { product_id: uuid(productId), shop_id: uuid(shopId) }
}

/**
 * Record one event for the signed-in staff member.
 * Silently does nothing in demo mode (no Supabase), when signed out, or on failure.
 */
export async function track(eventType, { productId = null, shopId = SHOP_ID, metadata = {} } = {}) {
  if (!isSupabaseConfigured || !supabase) return
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user?.id) return

    await supabase.from('engagement_events').insert({
      user_id: user.id,
      event_type: eventType,
      ...trackingIds({ productId, shopId }),
      metadata,
    })
  } catch {
    /* analytics is additive — never surface to the user */
  }
}

export const trackSessionStart = () => track('session_start')

export const trackProductAdded = ({ productId = null, name, hasBarcode = false, viaCamera = false } = {}) =>
  track('product_added', { productId, metadata: { name, has_barcode: hasBarcode, via_camera: viaCamera } })

export const trackProductEdited = ({ name, toStatus = null } = {}) =>
  track('product_edited', { metadata: { name, to_status: toStatus } })

export const trackStatusChanged = ({ productId = null, name = null, fromStatus = null, toStatus, daysToExpiry = null } = {}) =>
  track('status_changed', {
    productId,
    metadata: { name, from_status: fromStatus, to_status: toStatus, days_to_expiry: daysToExpiry },
  })

export const trackDigestCopied = ({ itemCount = 0, urgentCount = 0 } = {}) =>
  track('digest_copied', { metadata: { item_count: itemCount, urgent_count: urgentCount } })

export const trackCameraOpened = () => track('camera_opened')

export const trackBarcodeSuccess = (barcode) =>
  track('barcode_success', { metadata: { barcode, openfoodfacts_hit: true } })

export const trackBarcodeFail = (barcode = null, reason = 'lookup_failed') =>
  track('barcode_fail', { metadata: { barcode, reason } })
