/**
 * REFINER × THE MERCHANT — engagement events
 * Appends to public.engagement_events (REFINER Phase 0 schema).
 * Best-effort by design: analytics must never break a scan, save or close-out.
 */

import { supabase, isSupabaseConfigured } from './supabaseClient'

/**
 * Record one event for the signed-in staff member.
 * Silently does nothing in demo mode (no Supabase), when signed out, or on failure.
 */
export async function track(eventType, { productId = null, metadata = {} } = {}) {
  if (!isSupabaseConfigured || !supabase) return
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user?.id) return

    await supabase.from('engagement_events').insert({
      user_id: user.id,
      event_type: eventType,
      product_id: productId,
      metadata,
    })
  } catch {
    /* analytics is additive — never surface to the user */
  }
}

export const trackSessionStart = () => track('session_start')

export const trackProductAdded = ({ name, hasBarcode = false, viaCamera = false } = {}) =>
  track('product_added', { metadata: { name, has_barcode: hasBarcode, via_camera: viaCamera } })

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
