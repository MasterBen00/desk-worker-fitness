export type Pose = 'turn' | 'reach' | 'side'
export interface Move { name: string; pose: Pose; directions: string }
export const moves: Move[] = [
  { name: 'Neck rotation', pose: 'turn', directions: 'Sit tall with your shoulders down. Turn your head gently to one side, hold for five seconds, and come back to centre. Switch sides and repeat at your own pace.' },
  { name: 'Chest opener', pose: 'reach', directions: 'Sit away from the back of your chair. Let your shoulders settle, then gently draw them back and down as you open your chest. Release and repeat.' },
  { name: 'Side reach', pose: 'side', directions: 'Plant your feet and keep both hips on the chair. Reach one arm up and lean gently away from it. Come back upright, lower your arm, and switch sides.' },
]
export const plans = [[0, 1, 2], [1, 2, 0], [2, 0, 1]]
export const moveMs = 30_000
