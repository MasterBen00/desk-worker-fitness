<script setup lang="ts">
import ThemeToggle from './ThemeToggle.vue'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { cleanHistory, countdown, growSteps, localDay, shiftDay, streak, type Day, type History } from './activity'
import { breakBegan, breakTag, notifyStatus, sendNotification } from './notifications'
import { handleWake, nextBreak, readReminders, validSettings } from './reminders'
import { moveMs, moves, plans } from './routines'

const storageKey = 'desk-break-v1'
const blank: Day = { routine: false, steps: 0 }
const storeNotice = ref('')
const history = ref<History>({})
const goal = ref(5000)
const reminders = ref(readReminders(null))
const notifyWanted = ref(false)
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
  history.value = cleanHistory(saved?.history)
  reminders.value = readReminders(saved?.reminders)
  notifyWanted.value = saved?.notify === true
  if (Number.isSafeInteger(saved?.goal) && saved.goal > 0) goal.value = saved.goal
} catch {
  storeNotice.value = 'Saved activity could not be loaded.'
}
watch([history, goal, reminders, notifyWanted], () => {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ history: history.value, goal: goal.value, reminders: reminders.value, notify: notifyWanted.value }))
    if (storeNotice.value.startsWith('Device storage')) storeNotice.value = ''
  } catch {
    storeNotice.value = 'Device storage is unavailable. Activity and reminders may be lost when you close the page.'
  }
}, { deep: true })

const now = ref(Date.now())
const today = computed(() => localDay(new Date(now.value)))
const day = computed(() => history.value[today.value] ?? blank)
const goalDraft = ref<number | ''>(goal.value)
const stepDraft = ref<number | ''>('')
const logNotice = ref('')
const week = computed(() => Array.from({ length: 7 }, (_, index) => {
  const key = shiftDay(today.value, index - 6)
  const label = new Date(key + 'T12:00:00Z').toLocaleDateString('en', { weekday: 'short', timeZone: 'UTC' })
  return { key, label, ...history.value[key] ?? blank }
}))
const count = computed(() => streak(history.value, today.value))

function saveSteps() {
  const steps = growSteps(day.value.steps, Number(stepDraft.value))
  if (steps === null) {
    logNotice.value = 'Enter a positive whole number of steps.'
    return
  }
  history.value[today.value] = { ...day.value, steps }
  stepDraft.value = ''
  logNotice.value = 'Steps saved.'
}
function saveGoal() {
  const value = Number(goalDraft.value)
  if (!Number.isSafeInteger(value) || value < 1) {
    logNotice.value = 'Enter a positive whole number for your goal.'
    return
  }
  goal.value = value
  logNotice.value = 'Goal updated.'
}

const routine = computed(() => {
  const weekday = new Date(today.value + 'T12:00:00Z').getUTCDay()
  return plans[weekday % plans.length].map(index => moves[index])
})
const moveIndex = ref(0)
const move = computed(() => routine.value[moveIndex.value])
const moveEnds = ref(0)
const remaining = ref(moveMs)
const finished = ref(false)
const moveStatus = ref('')

function recordRoutine() {
  moveEnds.value = 0
  remaining.value = 0
  finished.value = true
  history.value[today.value] = { ...day.value, routine: true }
  moveStatus.value = 'Routine complete. Added to your activity history.'
}
function advance() {
  if (moveIndex.value === routine.value.length - 1) {
    recordRoutine()
    return
  }
  moveIndex.value++
  moveEnds.value = 0
  remaining.value = moveMs
  moveStatus.value = 'Ready for ' + move.value.name + '.'
}
function start() {
  now.value = Date.now()
  moveEnds.value = now.value + remaining.value
  moveStatus.value = ''
}
function pause() {
  remaining.value = Math.max(0, moveEnds.value - Date.now())
  moveEnds.value = 0
  if (!remaining.value) advance()
}
function reset() {
  moveIndex.value = 0
  moveEnds.value = 0
  remaining.value = moveMs
  finished.value = false
  moveStatus.value = ''
}
watch(today, reset)
const clock = computed(() => moveEnds.value ? countdown(moveEnds.value, now.value) : countdown(remaining.value, 0))

const reminderDraft = ref({ ...reminders.value.settings })
const reminderNotice = ref('')
const reminderDue = computed(() => reminders.value.due)
const meetingEnd = ref('')
const meetingInputVisible = ref(false)

function pauseForMeeting() {
  const end = new Date(meetingEnd.value).getTime()
  if (!Number.isFinite(end) || end <= Date.now()) {
    reminderNotice.value = 'Choose a meeting end time in the future.'
    return
  }
  reminders.value = { ...reminders.value, next: end, pausedUntil: end, due: false }
  meetingInputVisible.value = false
  reminderNotice.value = ''
}

function resumeReminders() {
  startReminders()
  reminderNotice.value = ''
}

function saveReminders() {
  const settings = { ...reminderDraft.value }
  if (!validSettings(settings)) {
    reminderNotice.value = 'Enter an interval of 1–240 minutes and work hours that are longer than the interval.'
    return
  }
  const current = reminders.value
  const changed = Object.keys(settings).some(key => {
    const field = key as keyof typeof settings
    return settings[field] !== current.settings[field]
  })
  if (changed) {
    now.value = Date.now()
    reminders.value = { settings, next: current.pausedUntil ?? (current.next ? nextBreak(now.value, settings) : 0), due: false, pausedUntil: current.pausedUntil }
  }
  reminderNotice.value = 'Reminder settings saved.'
}
function startReminders() {
  now.value = Date.now()
  const { settings } = reminders.value
  reminders.value = { settings, next: nextBreak(now.value, settings), due: false }
}
function stopReminders() {
  reminders.value = { ...reminders.value, next: 0, due: false, pausedUntil: undefined }
  meetingInputVisible.value = false
}
function dismissReminder() {
  const { settings, next } = reminders.value
  now.value = Date.now()
  reminders.value = { settings, next: next > now.value ? next : nextBreak(now.value, settings), due: false }
}
function snoozeReminder() {
  const { settings } = reminders.value
  now.value = Date.now()
  reminders.value = { settings, next: nextBreak(now.value, settings, 5), due: false }
}
const notificationApi = 'Notification' in window ? window.Notification : undefined
const permission = ref<string | undefined>(notificationApi?.permission)
const notifyFailed = ref(false)
const notify = computed(() => notifyStatus(notifyFailed.value ? undefined : permission.value, notifyWanted.value))
let shownBreak: Notification | null = null

async function enableNotifications() {
  if (!notificationApi) return
  try {
    permission.value = await notificationApi.requestPermission()
  } catch {
    permission.value = notificationApi.permission
  }
  if (permission.value !== 'granted') return
  // Sending one now shows whether this browser can deliver them at all.
  notifyFailed.value = !sendNotification(notificationApi, 'Break notifications are on', 'Keep Desk Break open to get them.', 'desk-break-on')
  notifyWanted.value = !notifyFailed.value
}
function notifyBreak(tag: string) {
  shownBreak = sendNotification(notificationApi, 'Time for a desk break', 'Change position and look at something far away for 20 seconds.', tag)
  if (shownBreak) shownBreak.onclick = () => {
    window.focus()
    shownBreak?.close()
  }
}
watch(reminderDue, due => {
  if (due) return
  shownBreak?.close()
  shownBreak = null
})
function tick() {
  const prior = today.value
  now.value = Date.now()
  if (prior === today.value && moveEnds.value && now.value >= moveEnds.value) advance()
  permission.value = notificationApi?.permission
  const before = reminders.value
  reminders.value = handleWake(before, now.value)
  // A break that came due before the page opened is already shown on the page.
  if (timer && notify.value === 'on' && breakBegan(before, reminders.value)) notifyBreak(breakTag(before))
}
watch(reminderDue, due => { document.title = due ? 'Break time · Desk Break' : 'Desk Break' }, { immediate: true })
let timer = 0
onMounted(() => {
  tick()
  timer = window.setInterval(tick, 250)
  document.addEventListener('visibilitychange', tick)
  window.addEventListener('focus', tick)
})
onUnmounted(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', tick)
  window.removeEventListener('focus', tick)
})
</script>

<template>
  <header class="masthead">
    <div class="wrap mast-inner">
      <a href="/" class="brand"><img src="/icon.svg?v=2" alt="" width="36" height="36"> Desk Break</a>
      <div class="header-actions"><a href="#activity">Activity</a><ThemeToggle /></div>
    </div>
  </header>
  <main class="wrap">
    <h1>Move a little. <em>Feel better.</em></h1>
    <div class="dashboard">
      <section class="panel stretch" aria-labelledby="stretch-title">
        <div class="section-head"><h2 id="stretch-title">Daily stretch</h2><span>{{ routine.length }} moves · 90 sec</span></div>
        <div class="stretch-body">
          <div class="move-copy">
            <p class="meta">{{ finished ? 'Finished' : 'Move ' + (moveIndex + 1) + ' of ' + routine.length }}</p>
            <h3>{{ finished ? 'Stretch complete' : move.name }}</h3>
            <p>{{ finished ? 'You’ve recorded today’s stretch.' : move.directions }}</p>
          </div>
          <div class="pose" aria-hidden="true">
            <svg viewBox="0 0 200 160" width="200" height="160" fill="none" :class="[move.pose, { moving: moveEnds }]" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
              <path class="chair" d="M65 77v41h52m-46 0v23m43-23v23"/>
              <path d="M87 108h39l11 28h15"/>
              <g class="torso"><path d="M87 108l4-42"/><g class="head"><circle cx="92" cy="42" r="13"/><path d="M97 43h2"/></g>
                <path v-if="move.pose === 'side'" d="M91 65l21-19 5-27m-26 46-16 23"/>
                <path v-else-if="move.pose === 'reach'" class="arms" d="M91 68l-22 13-14-8m36-5 25 10 14-9"/>
                <path v-else d="M91 68l15 24 18 2"/>
              </g>
            </svg>
          </div>
        </div>
        <div class="controls">
          <span class="timer" role="timer" aria-label="Time remaining">{{ clock }}</span>
          <button v-if="finished" type="button" @click="reset">Start again</button>
          <template v-else>
            <button v-if="moveEnds" type="button" @click="pause">Pause</button>
            <button v-else type="button" @click="start">{{ remaining === moveMs ? 'Start move' : 'Resume' }}</button>
            <button class="quiet" type="button" @click="advance">{{ moveIndex === routine.length - 1 ? 'Finish routine' : 'Next move' }}</button>
            <button class="quiet" type="button" @click="reset">Reset</button>
          </template>
        </div>
        <span class="sr-only" role="status">{{ moveStatus }}</span>
        <p class="meta footnote">Move within a comfortable range. Stop a movement if it hurts.</p>
      </section>
      <section class="panel reminders" aria-labelledby="reminder-title">
        <h2 id="reminder-title">Desk break reminders</h2>
        <p class="short">A prompt to change posture and give your eyes a break.</p>
        <p class="meta">Keep this page open for reminders. A sleeping device or paused tab can delay them.</p>
        <form class="reminder-settings" @submit.prevent="saveReminders">
          <label>Break interval in minutes <input v-model.number="reminderDraft.interval" type="number" min="1" max="240" required></label>
          <label class="reminder-checkbox"><input v-model="reminderDraft.workHours" type="checkbox"> Only during work hours</label>
          <div v-if="reminderDraft.workHours" class="controls">
            <label>Start <input v-model="reminderDraft.start" type="time" required></label>
            <label>End <input v-model="reminderDraft.end" type="time" required></label>
          </div>
          <button class="quiet" type="submit">Save settings</button>
          <p v-if="reminderNotice" class="meta" role="status">{{ reminderNotice }}</p>
        </form>
        <div class="controls">
          <button v-if="reminders.next" class="quiet" type="button" @click="stopReminders">Stop reminders</button>
          <button v-else class="quiet" type="button" @click="startReminders">Start reminders</button>
          <span v-if="reminders.next && !reminderDue" class="small-clock" role="timer" aria-label="Until next reminder">{{ countdown(reminders.next, now) }}</span>
        </div>
        <div v-if="reminders.pausedUntil" class="controls">
          <p role="status">Paused until {{ new Date(reminders.pausedUntil).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) }}</p>
          <button class="quiet" type="button" @click="resumeReminders">Resume reminders</button>
        </div>
        <button v-else-if="reminders.next && !meetingInputVisible" class="quiet" type="button" @click="meetingInputVisible = true">Pause until meeting ends</button>
        <form v-if="meetingInputVisible" class="controls" @submit.prevent="pauseForMeeting">
          <label>Meeting end <input v-model="meetingEnd" type="datetime-local" required></label>
          <button class="quiet" type="submit">Pause reminders</button>
          <button class="quiet" type="button" @click="meetingInputVisible = false">Cancel</button>
        </form>
        <div class="notify">
          <h3>Browser notifications</h3>
          <p v-if="notify === 'unsupported'" class="meta" role="status">This browser can’t show notifications from this page. Reminders still appear here.</p>
          <p v-else-if="notify === 'blocked'" class="meta" role="status">Notifications are blocked for this site. Allow them in your browser’s site settings to use them. Reminders still appear here.</p>
          <template v-else>
            <p class="meta">Get one notification when a break is due. This works only while this page is open.</p>
            <button v-if="notify === 'on'" class="quiet" type="button" @click="notifyWanted = false">Turn off notifications</button>
            <button v-else class="quiet" type="button" @click="enableNotifications">Turn on notifications</button>
            <span class="sr-only" role="status">{{ notify === 'on' ? 'Notifications are on.' : '' }}</span>
          </template>
        </div>
        <div v-if="reminderDue" class="prompt">
          <p role="alert">Change position, relax your shoulders, and look at something far away for 20 seconds.</p>
          <div class="controls">
            <button class="quiet" type="button" @click="snoozeReminder">Snooze 5 minutes</button>
            <button class="quiet" type="button" @click="dismissReminder">Dismiss</button>
          </div>
        </div>
      </section>
      <section id="activity" class="panel activity" aria-labelledby="activity-title">
        <div class="section-head"><h2 id="activity-title">Stretch history</h2><strong>{{ count }}-day streak</strong></div>
        <ol class="week">
          <li v-for="entry in week" :key="entry.key" :class="{ done: entry.routine, today: entry.key === today }">
            <span :title="entry.key">{{ entry.label }}</span><strong>{{ entry.routine ? '✓' : '·' }}</strong>
            <span class="sr-only">{{ entry.key }} {{ entry.routine ? 'complete' : 'open' }}</span>
          </li>
        </ol>
        <p class="meta">Complete a routine each day to build your streak. Activity is stored on this device.</p>
        <p v-if="storeNotice" role="status">{{ storeNotice }}</p>
      </section>
      <section class="panel steps" aria-labelledby="steps-title">
        <h2 id="steps-title">Today’s steps</h2>
        <p class="metric"><strong>{{ day.steps.toLocaleString() }}</strong> / {{ goal.toLocaleString() }}</p>
        <progress :value="Math.min(day.steps, goal)" :max="goal" aria-label="Daily step goal progress"></progress>
        <form @submit.prevent="saveSteps">
          <label for="step-entry">Steps to add</label>
          <div class="field-row"><input id="step-entry" v-model.number="stepDraft" type="number" min="1" step="1" required inputmode="numeric"><button type="submit">Log</button></div>
        </form>
        <form @submit.prevent="saveGoal">
          <label for="step-goal">Daily goal</label>
          <div class="field-row"><input id="step-goal" v-model.number="goalDraft" type="number" min="1" step="1" required inputmode="numeric"><button class="quiet" type="submit">Save</button></div>
        </form>
        <p class="meta notice" role="status">{{ logNotice }}</p>
      </section>
    </div>
  </main>
</template>
