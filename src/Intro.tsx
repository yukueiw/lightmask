// First-visit introduction: a tap-to-hide demo, then a way to try the real tool on a sample.
// The demo is a drawing so the repo never holds photos of real people.

import { useEffect, useState } from 'react'
// Same pastels as the real silhouette tool, so the demo looks like the result.
import { PASTELS } from './photo/masks'

const KEY = 'lightmask.intro'
// An AI-generated group photo served from public/. The sample button shows only once it exists.
export const SAMPLE_PHOTO = '/sample.jpg'

export function introSeen(): boolean {
  try {
    return localStorage.getItem(KEY) === 'seen'
  } catch {
    return false
  }
}

function rememberSeen() {
  try {
    localStorage.setItem(KEY, 'seen')
  } catch {
    // Private browsing: the intro shows again next time, which is fine.
  }
}

// Same-site check only: a missing file comes back as the app page, so look at the type.
function useSampleAvailable() {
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
type Person = { x: number; base: number; size: number; skin: string; body: string; legs?: boolean; color: number }
// Drawn back to front: two people further away (smaller, muted), one close up.
const PEOPLE: Person[] = [
  { x: 116, base: 132, size: 0.42, skin: '#a39184', body: '#55606a', legs: true, color: 0 },
  { x: 156, base: 134, size: 0.45, skin: '#9c8a7d', body: '#6a5f58', legs: true, color: 1 },
  { x: 62, base: 150, size: 1.2, skin: '#c9b29e', body: '#7a6f66', color: 3 },
]
// The passer-by the hint points at.
const HINT = 1

// Low buildings plus Philadelphia City Hall: wide mansard-roofed block with the central
// clock tower. Drawn wide so it also fills the sides when the box is wider than the picture.
function Skyline() {
  return (
    <g fill="#c3ced5">
      <path d="M-400 108 V96 H-300 V90 H-200 V98 H-60 V92 H20 V99 H90 V94 H128 V108 Z" />
      <path d="M240 108 V97 H330 V93 H640 V108 Z" />
      {/* Main block and corner pavilions with mansard roofs */}
      <rect x="128" y="84" width="112" height="24" />
      <path d="M128 84 V76 L131 72 H143 L146 76 V84 Z" />
      <path d="M222 84 V76 L225 72 H237 L240 76 V84 Z" />
      <path d="M160 84 V78 L163 75 H207 L210 78 V84 Z" />
      {/* Tower: stone base, clock stage, octagon, dome, statue */}
      <rect x="175" y="50" width="20" height="34" />
      <path d="M173 50 L175 46 H195 L197 50 Z" />
      <rect x="174" y="36" width="22" height="10" />
      <path d="M176 36 L178 32 H192 L194 36 Z" />
      <rect x="178" y="24" width="14" height="8" />
      <path d="M178 24 Q178 14 185 13 Q192 14 192 24 Z" />
      <rect x="183.6" y="8" width="2.8" height="5" />
      <circle cx="185" cy="6.6" r="1.6" />
      <circle cx="185" cy="41" r="3.2" fill="#dfe6ea" />
    </g>
  )
}

function Scene({ hidden, onTap }: { hidden: Set<number>; onTap: (i: number) => void }) {
  return (
    // Same box as the photo stage below, so the demo previews the real editing area.
    // The sky is CSS; ground and skyline run past the picture's edges to fill any shape.
    <div className="intro-stage">
      <svg
        viewBox="0 0 240 150"
        preserveAspectRatio="xMidYMax meet"
        className="intro-scene"
        role="img"
        aria-label="遠處是費城市政廳的剪影，中間兩個路人，前面一個人。點一下其中一個人讓他隱身"
      >
        <Skyline />
        <rect x="-400" y="108" width="1040" height="60" fill="#cfd7d2" />
        {PEOPLE.map((p, i) => {
          const off = hidden.has(i)
          const color = PASTELS[p.color]
          const k = p.size
          const hip = p.legs ? p.base - 30 * k : p.base
          const top = hip - 54 * k
          return (
            <g
              key={i}
              className={`intro-person${off ? ' off' : ''}`}
              onClick={() => onTap(i)}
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
            </g>
          )
        })}
        {hidden.size === 0 && (
          <circle
            className="intro-ping"
            cx={PEOPLE[HINT].x}
            cy={PEOPLE[HINT].base - 56 * PEOPLE[HINT].size}
            r={40 * PEOPLE[HINT].size}
            fill="none"
            stroke="#111"
            strokeWidth="1.5"
          />
        )}
      </svg>
    </div>
  )
}

export function Intro({ onClose, onSample }: { onClose: () => void; onSample: () => void }) {
  const [hidden, setHidden] = useState<Set<number>>(new Set())
  const sample = useSampleAvailable()
  const tap = (i: number) =>
    setHidden((h) => {
      const next = new Set(h)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })
  const done = (then: () => void) => () => {
    rememberSeen()
    then()
  }
  return (
    <section className="intro" aria-label="功能介紹">
      <h2 className="intro-title">發文前修圖、遮路人，照片不離開你的裝置</h2>
      <Scene hidden={hidden} onTap={tap} />
      <p className="intro-caption" aria-live="polite">
        {hidden.size === 0 ? '點一下不想入鏡的人 👆' : '這就是「隱身」。你的照片也能這樣處理，再點一次可以恢復。'}
      </p>
      <p className="muted small">
        還能一鍵補光（底片、直閃、夜拍救援），或自動幫臉打馬賽克。全部在瀏覽器裡完成，不上傳、不用註冊。
      </p>
      <div className="intro-actions">
        {sample && (
          <button className="big" onClick={done(onSample)}>
            用範例照片試試
          </button>
        )}
        <button className={sample ? 'big ghost' : 'big'} onClick={done(onClose)}>
          {sample ? '用我的照片' : '開始使用'}
        </button>
      </div>
    </section>
  )
}
