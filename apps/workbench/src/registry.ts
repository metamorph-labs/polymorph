import type { Registry } from '@polymorph/registry'

import registryJson from '../../../registry/registry.json'

/**
 * The registry, as the workbench reads it. `predev`/`prebuild` generate it from this tree, the
 * same way the docs app does, and it is never committed. The JSON import is structurally typed.
 * The cast narrows it to the `Registry` interface, which the generator validates against its
 * schema before writing. The composer reads it for its palette of insertable members and its
 * inspector's props.
 */
export const REGISTRY = registryJson as unknown as Registry
