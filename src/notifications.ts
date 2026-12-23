type BreakState = { due: boolean; next: number }
type NotificationApi = {
  new (title: string, options?: { body?: string; tag?: string; icon?: string }): Notification
  permission: string
}
export type NotifyStatus = 'unsupported' | 'blocked' | 'on' | 'off'

// The saved choice never counts as on without a current browser permission.
export function notifyStatus(permission: string | undefined, wanted: boolean): NotifyStatus {
  if (permission === undefined) return 'unsupported'
  if (permission === 'denied') return 'blocked'
  return wanted && permission === 'granted' ? 'on' : 'off'
}

// A break stays due until it is answered, so only the change to due counts.
// Hours missed during sleep are one change, not one per missed interval.
export function breakBegan(before: BreakState, after: BreakState) {
  return !before.due && after.due
}

// Tabs that loaded the same timer share a tag, so the browser shows one notification for them.
export function breakTag(before: BreakState) {
  return 'desk-break-' + before.next
}

// Some mobile browsers have the API but throw here because they need a service worker.
export function sendNotification(Api: NotificationApi | undefined, title: string, body: string, tag: string) {
  if (!Api || Api.permission !== 'granted') return null
  try {
    return new Api(title, { body, tag, icon: '/icon.svg?v=2' })
  } catch {
    return null
  }
}
