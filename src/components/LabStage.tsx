import type { LabId } from '../types/curriculum'
import { CliSim } from './labs/CliSim'
import { MatchSim } from './labs/MatchSim'
import { LoopSim } from './labs/LoopSim'
import { OwnershipSim } from './labs/OwnershipSim'
import { EffectsSim } from './labs/EffectsSim'
import { RefinementSim } from './labs/RefinementSim'
import { WasmMemorySim } from './labs/WasmMemorySim'
import { WasmFluidSim } from './labs/WasmFluidSim'
import { SoaSim } from './labs/SoaSim'
import { NativeUiSim } from './labs/NativeUiSim'
import { BloodGame } from './labs/BloodGame'
import { ApiSim } from './labs/ApiSim'

export interface LabMeta {
  id: LabId
  title: string
  category: string
  summary: string
}

export const LAB_CATALOG: LabMeta[] = [
  { id: 'cli-sim', title: 'Blood CLI terminal', category: 'Core', summary: 'Run blood new, test, check, lint, and guide interactively.' },
  { id: 'match-sim', title: 'Pattern & is matcher', category: 'Core', summary: 'Step through exhaustive match arms, guards, and is bindings.' },
  { id: 'loop-sim', title: 'Stateful loop stepper', category: 'Core', summary: 'Watch continue(..) reuse one frame versus recursive stacks.' },
  { id: 'ownership-sim', title: 'Ownership & borrow sim', category: 'Core', summary: 'Inspect 24-byte headers, moves, live_view, and arena escapes.' },
  { id: 'effects-sim', title: 'Effects & layer wirer', category: 'Core', summary: 'Swap Host, MemFs, and unwired layers without editing logic.' },
  { id: 'refinement-sim', title: 'Refinement type prover', category: 'Core', summary: 'See what where clauses prove, reject, or check at runtime.' },
  { id: 'wasm-memory-sim', title: 'WASM memory & views', category: 'WASM', summary: 'Inspect blood_alloc slices, u32 >>> 0, and memory.grow detach.' },
  { id: 'wasm-fluid-sim', title: 'Blood fluid particle lab', category: 'WASM', summary: 'Click to splash, hold to pull a crimson stippled particle canvas.' },
  { id: 'soa-sim', title: 'AoS vs SoA cache lines', category: 'Game', summary: 'Compare wasted bytes against @derive(std.SoA) dense reads.' },
  { id: 'native-ui-sim', title: 'Cross-platform pkg/ui', category: 'Native', summary: 'Preview one Blood UI across Browser, macOS, Linux, and Terminal.' },
  { id: 'blood-game', title: 'Crimson Drift arcade', category: 'Game', summary: 'Playable top-down arena shooter mirroring Blood SoA code.' },
  { id: 'api-sim', title: 'API & CF Worker edge', category: 'Web', summary: 'Compare Native pkg/http + bsqlite vs Blood WASM on Cloudflare Workers.' },
]

export function LabStage({ labId }: { labId: LabId }) {
  switch (labId) {
    case 'cli-sim':
      return <CliSim />
    case 'match-sim':
      return <MatchSim />
    case 'loop-sim':
      return <LoopSim />
    case 'ownership-sim':
      return <OwnershipSim />
    case 'effects-sim':
      return <EffectsSim />
    case 'refinement-sim':
      return <RefinementSim />
    case 'wasm-memory-sim':
      return <WasmMemorySim />
    case 'wasm-fluid-sim':
      return <WasmFluidSim />
    case 'soa-sim':
      return <SoaSim />
    case 'native-ui-sim':
      return <NativeUiSim />
    case 'blood-game':
      return <BloodGame />
    case 'api-sim':
      return <ApiSim />
  }
}
