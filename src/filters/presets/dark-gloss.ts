import type { FilterPreset } from '../types'

// The "黑黑亮亮" look: deep blacks, highlights and sheen kept, colours muted,
// faces left brighter than the rest. Tuned against before/after pairs.
const preset: FilterPreset = {
  id: 'dark-gloss',
  name: '黑亮',
  description: '壓暗但保留反光，黑色穿搭和皮革更有質感',
  order: 60,
  defaultStrength: 90,
  params: {
    darken: 1,
    clarity: 0.35,
    saturation: -0.35,
    warmth: -0.1,
    skinSmooth: 0.3,
  },
}

export default preset
