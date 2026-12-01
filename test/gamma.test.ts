/**
 * complex_gamma v0.5.0 — Γ(z), log Γ(z), the exact integer factorial string, the
 * measured functional-equation residual, and the three honest edges (simple pole
 * at non-positive integers, overflow beyond the double range, underflow to zero).
 *
 * ORACLE: test/oracle/anchors.py
 *   Section G prints every number asserted here. The reference is an asymptotic
 *   Stirling/Bernoulli series with argument reduction — a different algorithm
 *   from the plugin's Lanczos rational approximation — and for real arguments the
 *   oracle compares that reference against CPython's `math.gamma` / `math.lgamma`
 *   (the definition-level ruler). Its --check run also asserts the functional
 *   equation, the reflection identity, Γ(1/2)² = π, |Γ(1+i)|² = π/sinh(π) and
 *   Γ(n) = (n−1)! so that a wrong constant on either side cannot pass unnoticed.
 */

import { describe, expect, it } from 'vitest'
import { resolveConfig } from '../src/index.ts'
import { buildComplexTools } from '../src/tools.ts'
import { assertLossless } from './helpers/lossless-json.ts'

const tools = buildComplexTools(resolveConfig({}))

type Exec = (args: unknown) => Promise<unknown>
const run = (args: unknown): Promise<unknown> => (tools.complex_gamma.execute as Exec)(args)

interface GammaOut {
  valid: boolean
  error?: string
  input?: { rect: string }
  pole?: boolean
  reflected?: boolean
  overflow?: boolean
  underflow?: boolean
  gamma?: { re: number; im: number; rect: string; modulus: number; argumentDeg: number }
  logGamma?: { re: number; im: number; rect: string }
  factorial?: string
  recurrenceResidual?: number
  note?: string
}

/** Relative comparison, so 1e-10-level cleaning differences never mask a real error. */
function expectClose(actual: number | undefined, expected: number, label: string, tol = 1e-9): void {
  expect(actual, label).toBeTypeOf('number')
  const scale = Math.max(1, Math.abs(expected))
  expect(Math.abs((actual as number) - expected), `${label}: got ${String(actual)}, want ${expected}`)
    .toBeLessThanOrEqual(tol * scale)
}

async function gammaOf(z: string): Promise<GammaOut> {
  const out = (await run({ z })) as GammaOut
  expect(out.valid).toBe(true)
  return out
}

describe('complex_gamma — real arguments (oracle section G, math.gamma as the ruler)', () => {
  it('Γ(1/2) = √π with the principal log Γ and no factorial field', async () => {
    const out = await gammaOf('0.5')
    expectClose(out.gamma?.re, 1.7724538509055165, 're')
    expect(out.gamma?.im).toBe(0)
    expectClose(out.gamma?.modulus, 1.7724538509055165, 'modulus')
    expectClose(out.logGamma?.re, 0.5723649429247004, 'log gamma re')
    expect(out.logGamma?.im).toBe(0)
    expect(out.factorial).toBeUndefined()
    expect(out.reflected).toBe(false)
    expect(out.pole).toBe(false)
  })

  it('Γ(1) = Γ(2) = 1 and the factorial string is exact', async () => {
    const one = await gammaOf('1')
    expectClose(one.gamma?.re, 1, 'gamma(1)')
    expect(one.factorial).toBe('1')
    expectClose(one.logGamma?.re, 0, 'log gamma(1)', 1e-11)
    const two = await gammaOf('2')
    expectClose(two.gamma?.re, 1, 'gamma(2)')
    expect(two.factorial).toBe('1')
  })

  it('Γ(n) = (n−1)! carries the exact integer as a string', async () => {
    expect((await gammaOf('3')).factorial).toBe('2')
    expect((await gammaOf('4')).factorial).toBe('6')
    expect((await gammaOf('6')).factorial).toBe('120')
    expect((await gammaOf('10')).factorial).toBe('362880')
    const g10 = await gammaOf('10')
    expectClose(g10.gamma?.re, 362880, 'gamma(10)')
  })

  it('Γ(3.5), Γ(3.7) and Γ(10.25) match the oracle', async () => {
    expectClose((await gammaOf('3.5')).gamma?.re, 3.3233509704478266, 'gamma(3.5)')
    const g37 = await gammaOf('3.7')
    expectClose(g37.gamma?.re, 4.170651783796627, 'gamma(3.7)')
    expectClose(g37.logGamma?.re, 1.4280723266653936, 'log gamma(3.7)')
    expectClose((await gammaOf('10.25')).gamma?.re, 639232.5987795808, 'gamma(10.25)')
  })

  it('Γ(0.001) is large but finite (no infinity, no faked 1/0.001)', async () => {
    const out = await gammaOf('0.001')
    expectClose(out.gamma?.re, 999.4237724845934, 'gamma(0.001)')
    expectClose(out.logGamma?.re, 6.907178885383852, 'log gamma(0.001)')
    expect(out.overflow).toBe(false)
    expect(out.underflow).toBe(false)
  })

  it('Γ(171) = 170! stays finite and keeps its decimals (no rounding overflow)', async () => {
    const out = await gammaOf('171')
    expectClose(out.gamma?.re, 7.257415615308056e306, 'gamma(171)')
    expectClose(out.logGamma?.re, 706.5730622457874, 'log gamma(171)')
    expect(out.factorial?.length).toBe(307)
    expect(out.factorial?.startsWith('72574156153079989')).toBe(true)
    expect(out.overflow).toBe(false)
  })
})

describe('complex_gamma — negative real arguments use the reflection formula', () => {
  it('Γ(−1/2) = −2√π, reflected, with log Γ omitted', async () => {
    const out = await gammaOf('-0.5')
    expect(out.reflected).toBe(true)
    expectClose(out.gamma?.re, -3.5449077018110375, 'gamma(-0.5)')
    expect(Math.abs(out.gamma?.im as number)).toBeLessThan(1e-12)
    expect(out.logGamma).toBeUndefined()
    expect(out.note).toContain('reflection formula')
  })

  it('Γ(−3/2) and Γ(−5/2) match the oracle', async () => {
    expectClose((await gammaOf('-1.5')).gamma?.re, 2.363271801207368, 'gamma(-1.5)')
    expectClose((await gammaOf('-2.5')).gamma?.re, -0.9453087204829465, 'gamma(-2.5)')
  })
})

describe('complex_gamma — complex arguments', () => {
  it('Γ(1+i) has the documented rectangular form, modulus and log', async () => {
    const out = await gammaOf('1+i')
    expectClose(out.gamma?.re, 0.498015668118355, 're')
    expectClose(out.gamma?.im, -0.15494982830181056, 'im')
    expectClose(out.gamma?.modulus, 0.5215640468649393, 'modulus')
    expectClose(out.gamma?.argumentDeg, -17.28271729376328, 'arg')
    expectClose(out.logGamma?.re, -0.6509231993018574, 'log re')
    expectClose(out.logGamma?.im, -0.3016403204675333, 'log im')
    expect(out.reflected).toBe(false)
  })

  it('Γ(i) reflects onto the half plane where the series converges', async () => {
    const out = await gammaOf('i')
    expect(out.reflected).toBe(true)
    expectClose(out.gamma?.re, -0.15494982830181084, 're')
    expectClose(out.gamma?.im, -0.49801566811835646, 'im')
    expect(out.logGamma).toBeUndefined()
  })

  it('Γ(1+2i), Γ(2−3i) and Γ(1/2+i/2) match the oracle', async () => {
    const a = await gammaOf('1+2i')
    expectClose(a.gamma?.re, 0.15190400267003912, '1+2i re')
    expectClose(a.gamma?.im, 0.01980488016185564, '1+2i im')
    const b = await gammaOf('2-3i')
    expectClose(b.gamma?.re, -0.08239527266561135, '2-3i re')
    expectClose(b.gamma?.im, -0.09177428743525902, '2-3i im')
    const c = await gammaOf('0.5+0.5i')
    expectClose(c.gamma?.re, 0.8181639995417376, '0.5+0.5i re')
    expectClose(c.gamma?.im, -0.7633138287139726, '0.5+0.5i im')
    expectClose(c.logGamma?.im, -0.7507292021220502, '0.5+0.5i log im')
  })

  it('Γ(3+10i) shrinks in magnitude — the small components are not snapped to 0', async () => {
    const out = await gammaOf('3+10i')
    expectClose(out.gamma?.re, -7.225894594217667e-5, 're')
    expectClose(out.gamma?.im, -9.883111320665032e-5, 'im')
    expectClose(out.gamma?.modulus, 1.2242934373074186e-4, 'modulus')
    expectClose(out.logGamma?.re, -9.007976480255948, 'log re')
    expectClose(out.logGamma?.im, 16.647441415478653, 'log im')
  })

  it('Γ(−1/2+2i) and Γ(−5/2−4i) match the oracle and omit log Γ', async () => {
    const a = await gammaOf('-0.5+2i')
    expectClose(a.gamma?.re, -0.03903884916211583, 're')
    expectClose(a.gamma?.im, -0.03516787606268721, 'im')
    expect(a.logGamma).toBeUndefined()
    const b = await gammaOf('-2.5-4i')
    expectClose(b.gamma?.re, -2.832774056308955e-5, 're')
    expectClose(b.gamma?.im, -5.018195008922741e-5, 'im')
    expect(b.logGamma).toBeUndefined()
  })
})

describe('complex_gamma — honest edges', () => {
  it('non-positive integers are poles: pole flag, no gamma, no logGamma, no factorial', async () => {
    for (const z of ['0', '-1', '-2', '-10']) {
      const out = await gammaOf(z)
      expect(out.pole, `pole at ${z}`).toBe(true)
      expect(out.gamma).toBeUndefined()
      expect(out.logGamma).toBeUndefined()
      expect(out.factorial).toBeUndefined()
      expect(out.note).toContain('simple pole')
    }
  })

  it('a near-pole such as −1 + 0.001i is not a pole (real integers only)', async () => {
    const out = await gammaOf('-1+0.001i')
    expect(out.pole).toBe(false)
    expectClose(out.gamma?.re, -0.42278383077666354, 're')
    expectClose(out.gamma?.im, 999.9985881611452, 'im')
  })

  it('Γ(172) overflows: no gamma field, logGamma finite, exact factorial still given', async () => {
    const out = await gammaOf('172')
    expect(out.overflow).toBe(true)
    expect(out.gamma).toBeUndefined()
    expectClose(out.logGamma?.re, 711.71472580229, 'log gamma(172)')
    expect(out.note).toContain('exceeds the double range')
    // 171! is 310 digits (oracle section G prints the count) — the exact string is
    // the one thing that still works where the double value overflows
    expect(out.factorial?.length).toBe(310)
  })

  it('Γ(−171.5) underflows to a real 0 and says so', async () => {
    const out = await gammaOf('-171.5')
    expect(out.underflow).toBe(true)
    expect(out.gamma?.re).toBe(0)
    expect(out.gamma?.im).toBe(0)
    expect(out.note).toContain('underflows')
  })
})

describe('complex_gamma — contract details', () => {
  it('reports the measured functional-equation residual for ordinary points', async () => {
    for (const z of ['0.5', '1+i', '2-3i', '3+10i']) {
      const out = await gammaOf(z)
      expect(out.recurrenceResidual, `residual at ${z}`).toBeTypeOf('number')
      expect(out.recurrenceResidual as number).toBeLessThan(1e-12)
      expect(out.recurrenceResidual as number).toBeGreaterThanOrEqual(0)
    }
  })

  it('omits the residual at a pole (there is no identity to measure)', async () => {
    const out = await gammaOf('-1')
    expect(out.recurrenceResidual).toBeUndefined()
  })

  it('rejects unparsable input without inventing a value', async () => {
    const bad = (await run({ z: 'not a number' })) as GammaOut
    expect(bad.valid).toBe(false)
    expect(bad.gamma).toBeUndefined()
  })

  it('renders a value, a pole and an overflow differently', async () => {
    const value = (await run({ z: '1+i' })) as GammaOut
    const text = tools.complex_gamma.output.render({ z: '1+i' }, value)[0]?.text ?? ''
    expect(text).toContain('Γ(1+1i) = 0.4980156681-0.1549498283i')
    expect(text).toContain('log Γ =')
    const pole = (await run({ z: '-2' })) as GammaOut
    expect(tools.complex_gamma.output.render({ z: '-2' }, pole)[0]?.text).toContain('simple pole')
    const overflow = (await run({ z: '172' })) as GammaOut
    expect(tools.complex_gamma.output.render({ z: '172' }, overflow)[0]?.text).toContain('overflow')
  })

  it('stays lossless: no undefined keys, no −0, no non-finite numbers', async () => {
    for (const z of ['0.5', '1+i', '-0.5', '-2', '172', '-171.5', '3+10i']) {
      const value = await run({ z })
      assertLossless(value)
    }
  })
})
