import { fileUploadRetryLaw } from '@polymorph/conformance/file-upload-retry'

import { solidAdapter } from '../conformance/solid'

/**
 * FileUpload in the Solid shell: which failed rows offer a retry
 * (`design/components/file-upload.md`), as `@polymorph/conformance/file-upload-retry`
 * states it for every web shell.
 */
fileUploadRetryLaw({ shell: 'Solid', adapter: solidAdapter })
