// The empty photo stage doubles as the introduction: a drawn scene where tapping a person
// turns them into a colour block, behind the usual photo picker. The scene is a drawing so
// the repo never holds photos of real people. FeaturePanel is the longer text version,
// opened from the footer.

import { useEffect, useState } from 'react'
import { BRIDGE, BRIDGE_CABLES, BRIDGE_SUSPENDERS } from './bridge'
import { CITY_HALL } from './cityHall'
// Same pastels as the real silhouette tool, so the demo looks like the result.
import { PASTELS } from './photo/masks'

// An AI-generated group photo served from public/. The sample button shows only once it exists.
export const SAMPLE_PHOTO = '/sample.jpg'

// Same-site check only: a missing file comes back as the app page, so look at the type.
export function useSampleAvailable() {
  const [ok, setOk] = useState(false)
  useEffect(() => {
    let live = true
    fetch(SAMPLE_PHOTO, { method: 'HEAD' })
      .then((r) => live && setOk(r.ok && (r.headers.get('content-type') ?? '').startsWith('image/')))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])
  return ok
}

// legs: whole figure visible (feet on the ground); otherwise the frame cuts it at the chest.
// walk: crosses the frame on a loop (video scene).
type Person = {
  x: number
  base: number
  size: number
  skin: string
  body: string
  legs?: boolean
  walk?: boolean
  color: number
}
// Drawn back to front. Coordinates are in the people layer's viewBox (y 70–150), which sits in
// the bottom of the stage, below the picker.
const PHOTO_PEOPLE: Person[] = [
  { x: 116, base: 132, size: 0.42, skin: '#a39184', body: '#55606a', legs: true, color: 0 },
  { x: 156, base: 134, size: 0.45, skin: '#9c8a7d', body: '#6a5f58', legs: true, color: 1 },
  { x: 70, base: 150, size: 0.7, skin: '#c9b29e', body: '#7a6f66', color: 5 },
]
const VIDEO_PEOPLE: Person[] = [
  { x: 190, base: 131, size: 0.4, skin: '#a39184', body: '#5d6a58', legs: true, color: 4 },
  { x: 150, base: 140, size: 0.48, skin: '#9c8a7d', body: '#6a5f58', legs: true, walk: true, color: 1 },
  { x: 70, base: 150, size: 0.7, skin: '#c9b29e', body: '#7a6f66', color: 5 },
]
// Index of the person the hint points at: a passer-by.
const HINT = 1

export type SceneKind = 'photo' | 'video'

// Caption for the scene, shown by the picker so the picker keeps its usual spot.
export function sceneCaption(kind: SceneKind, hiddenCount: number) {
  if (kind === 'video')
    return hiddenCount === 0 ? '點一下走過去的人 👆' : '影片裡色塊會一路跟著人走，再點一次可以恢復'
  return hiddenCount === 0 ? '點一下不想入鏡的人 👆' : '這就是「隱身」，再點一次可以恢復'
}

const FAR = '#c3ced5'

// Low buildings plus City Hall, drawn wide so they also fill the sides of a wide box.
function CityHallSkyline() {
  return (
    <g fill={FAR}>
      <path d="M-400 108 V96 H-300 V90 H-200 V98 H-60 V92 H20 V99 H90 V94 H138 V108 Z" />
      <path d="M232 108 V97 H330 V93 H640 V108 Z" />
      <path d={CITY_HALL} />
    </g>
  )
}

// The bridge, with its deck and first cable carried on past the left edge for wide boxes.
function BridgeSkyline() {
  return (
    <g>
      <path d="M240 108 V99 H330 V95 H640 V108 Z" fill={FAR} />
      <rect x="-400" y="51.5" width="403" height="11.9" fill={FAR} />
      <path d={BRIDGE} fill={FAR} fillRule="evenodd" />
      <path d={BRIDGE_CABLES} fill="none" stroke={FAR} strokeWidth="0.7" />
      <path d={BRIDGE_SUSPENDERS} fill="none" stroke={FAR} strokeWidth="0.3" />
    </g>
  )
}

export function StageScene({ kind, onHiddenChange }: { kind: SceneKind; onHiddenChange?: (count: number) => void }) {
  const people = kind === 'video' ? VIDEO_PEOPLE : PHOTO_PEOPLE
  const [hidden, setHidden] = useState<Set<number>>(new Set())
  useEffect(() => onHiddenChange?.(hidden.size), [hidden, onHiddenChange])
  const tap = (i: number) =>
    setHidden((h) => {
      const next = new Set(h)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })
  return (
    <div className={`scene scene-${kind}`}>
      {/* Sky is CSS; ground and skyline run past the picture's edges to fill any box shape. */}
      <svg
        viewBox="0 0 240 150"
        preserveAspectRatio="xMidYMax meet"
        className="scene-svg"
        role="img"
        aria-label={
          kind === 'video'
            ? '遠處是布魯克林大橋的剪影，一個路人從畫面走過，前面一個人。點一下其中一個人讓他隱身'
            : '遠處是費城市政廳的剪影，中間兩個路人，前面一個人。點一下其中一個人讓他隱身'
        }
      >
        {kind === 'video' ? <BridgeSkyline /> : <CityHallSkyline />}
        <rect x="-400" y="108" width="1040" height="60" fill="#cfd7d2" />
      </svg>
      {/* People get their own layer in the bottom of the stage, so they never sit under the
          photo picker; the skyline layer above still fills the whole stage. */}
      <svg viewBox="0 70 240 80" preserveAspectRatio="xMidYMax meet" className="scene-people" overflow="visible">
        {people.map((p, i) => {
          const off = hidden.has(i)
          const color = PASTELS[p.color]
          const k = p.size
          const hip = p.legs ? p.base - 30 * k : p.base
          const top = hip - 54 * k
          const person = (
            <g
              key={i}
              className={`scene-person${off ? ' off' : ''}`}
              onClick={() => tap(i)}
              role="button"
              aria-pressed={off}
              aria-label={off ? '恢復這個人' : '讓這個人隱身'}
              style={{ transformOrigin: `${p.x}px ${p.base - 20 * k}px` }}
            >
              {/* Bigger invisible target for fingers. */}
              <rect x={p.x - 34 * k} y={top - 30 * k} width={68 * k} height={p.base - top + 30 * k} fill="transparent" />
              <path
                d={`M${p.x - 30 * k} ${hip} Q${p.x - 30 * k} ${top} ${p.x} ${top} Q${p.x + 30 * k} ${top} ${p.x + 30 * k} ${hip} Z`}
                fill={off ? color : p.body}
              />
              {p.legs && (
                <g fill={off ? color : p.body}>
                  <rect x={p.x - 20 * k} y={hip - 1} width={15 * k} height={p.base - hip + 1} />
                  <rect x={p.x + 5 * k} y={hip - 1} width={15 * k} height={p.base - hip + 1} />
                </g>
              )}
              <circle cx={p.x} cy={top - 26 * k} r={19 * k} fill={off ? color : p.skin} />
              {i === HINT && hidden.size === 0 && (
                <circle
                  className="scene-ping"
                  cx={p.x}
                  cy={p.base - 56 * k}
                  r={40 * k}
                  fill="none"
                  stroke="#111"
                  strokeWidth="1.5"
                />
              )}
            </g>
          )
          // The walker's outer group moves; the inner one keeps the tap "pop".
          return p.walk ? (
            <g key={i} className="scene-walker">
              {person}
            </g>
          ) : (
            person
          )
        })}
      </svg>
      {kind === 'video' && <div className="scene-progress" aria-hidden="true" />}
    </div>
  )
}

export function FeaturePanel({ onClose }: { onClose: () => void }) {
  return (
    <section className="features" aria-label="功能介紹">
      <h2 className="features-title">發文前修圖、遮路人，照片不離開你的裝置</h2>
      <ul>
        <li>
          <strong>補光濾鏡</strong>：底片、直閃、夜拍救援，一鍵補光
        </li>
        <li>
          <strong>自動遮臉</strong>：找出照片和影片裡的臉，打上馬賽克
        </li>
        <li>
          <strong>隱身</strong>：把路人換成色塊，只留下你想留的人。還沒選照片時，可以在照片區點人試試看
        </li>
      </ul>
      <p className="muted small">全部在瀏覽器裡完成，不上傳、不用註冊，也不用裝 App。</p>
      <button className="link" onClick={onClose}>
        收起
      </button>
    </section>
  )
}
