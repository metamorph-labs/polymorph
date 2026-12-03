import { fileUploadRetryLaw } from '@polymorph/conformance/file-upload-retry'

import { svelteAdapter } from '../conformance/svelte'

/**
 * FileUpload in the Svelte shell: which failed rows offer a retry
 * (`design/components/file-upload.md`), as `@polymorph/conformance/file-upload-retry`
 * states it for every web shell.
 */
fileUploadRetryLaw({ shell: 'Svelte', adapter: svelteAdapter })
