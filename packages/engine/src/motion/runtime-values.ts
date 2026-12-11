/**
 * The motion values a page ships: `design/motion/motion.json` without the
 * parts only a person reads.
 *
 * The file's `patterns` section describes each pattern in prose (its
 * properties, its use, its reduced-motion projection), and the engine reads
 * three numbers from it. Everything else in the file is a value the engine or
 * a binding reads. This function returns the file with `patterns` cut to those
 * three, so the engine's build can write that into the published module in
 * place of the whole file (`motion-runtime-data.ts`), and `MOTION_VALUES` is
 * the same object whether a page runs the source or the build.
 *
 * It reads only what it returns, so it gives back an equal object when it is
 * handed its own result.
 */
export function motionRuntimeValues<
  Source extends {
    patterns: {
      collapse: { modes: { resize: { snapBelowPx: number } } }
      swap: { distance: string; overlap: number }
    }
  },
>(source: Source) {
  const { patterns, ...values } = source
  return {
    ...values,
    patterns: {
      collapse: { modes: { resize: { snapBelowPx: patterns.collapse.modes.resize.snapBelowPx } } },
      swap: { distance: patterns.swap.distance, overlap: patterns.swap.overlap },
    },
  }
}
