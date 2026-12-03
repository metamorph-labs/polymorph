import { fileUploadRetryLaw } from '@polymorph/conformance/file-upload-retry'

import { elementsAdapter } from '../conformance/elements'

/**
 * FileUpload in the Elements shell: which failed rows offer a retry
 * (`design/components/file-upload.md`), as `@polymorph/conformance/file-upload-retry`
 * states it for every web shell.
 */
fileUploadRetryLaw({ shell: 'Elements', adapter: elementsAdapter })
