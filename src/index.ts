/**
 * dsh-complex — complex-number math toolbox for DeepSeek Harness.
 *
 * Nine pure-math tools, zero runtime dependencies:
 *   complex_parse      — parse "3+4i" / "5∠53.13°" into a full summary
 *   complex_calc       — add / subtract / multiply / divide / conjugate / reciprocal / integer power / complex power
 *   complex_convert    — polar <-> rectangular conversion
 *   complex_functions  — principal values of the elementary and inverse functions
 *   complex_roots      — all n n-th roots of a complex number
 *   complex_quadratic  — solve a z² + b z + c = 0 with complex coefficients
 *   complex_poly       — evaluate a polynomial (with derivative) and find all roots
 *   complex_mobius     — Möbius maps: apply / inverse / fixed points / compose
 *   complex_gamma      — Γ(z) and log Γ(z), with poles / overflow / underflow reported as facts
 *
 * All computation is closed-form local arithmetic on the principal branch;
 * no network, no processes, no eval.
 *
 * @module dsh-complex
 */

import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import z from '@deepseek-ai/schemastery'
import { buildComplexTools, type ToolSet } from './tools.ts'

/** Stable Cordis plugin name (also the config key under `plugins:`). */
export const name = 'dsh-complex'

/** Services required before tool registration can start. */
export const inject = ['agents', 'tools']

/** Plugin configuration, resolved with defaults by the loader. */
export interface Config {
  /** Decimal places every output number is rounded to (1–15). */
  roundPlaces?: number
}

export const Config: z<Config> = z.object({
  roundPlaces: z.number().step(1).min(1).max(15).default(10),
})

/** Config with every default resolved (all fields guaranteed). */
export interface ResolvedConfig {
  roundPlaces: number
}

/** Resolve loader config into the effective runtime config. */
export function resolveConfig(config: Config): ResolvedConfig {
  return {
    roundPlaces: config.roundPlaces ?? 10,
  }
}

/** Register every complex tool on one agent; returns the disposer. */
function decorate(agent: Agent, tools: ToolSet): () => void {
  const disposers = Object.values(tools).map((definition) => agent.ctx.tools.register(definition))
  return () => {
    for (const dispose of disposers) {
      try {
        dispose()
      } catch {
        // already disposed
      }
    }
  }
}

/** Mount the complex tools on every live agent and every future one. */
export function apply(ctx: Context, config: Config): void {
  const resolved = resolveConfig(config)
  const tools = buildComplexTools(resolved)
  const disposers = new Set<() => void>()

  const decorateAgent = (agent: Agent): void => {
    try {
      disposers.add(decorate(agent, tools))
    } catch (error) {
      ctx.logger('complex').warn(`tool registration for agent ${agent.id} failed: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  for (const agent of ctx.agents.list()) decorateAgent(agent)
  const off = ctx.on('agent/created', ({ agent }) => decorateAgent(agent))

  ctx.effect(() => () => {
    off()
    for (const dispose of disposers) {
      try {
        dispose()
      } catch {
        // already disposed
      }
    }
    disposers.clear()
  })
}
