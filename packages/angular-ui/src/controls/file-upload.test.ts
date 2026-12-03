import { fileUploadRetryLaw } from '@polymorph/conformance/file-upload-retry'

import { angularAdapter } from '../conformance/angular'

/**
 * FileUpload in the Angular shell: which failed rows offer a retry
 * (`design/components/file-upload.md`), as `@polymorph/conformance/file-upload-retry`
 * states it for every web shell.
 */
fileUploadRetryLaw({ shell: 'Angular', adapter: angularAdapter })
