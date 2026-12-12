import { provideZonelessChangeDetection } from '@angular/core'
import { createApplication } from '@angular/platform-browser'

// Angular's application runtime alone: the baseline before a vocabulary member is created.
await createApplication({ providers: [provideZonelessChangeDetection()] })
const button = document.createElement('button')
button.type = 'button'
button.textContent = 'Save'
document.getElementById('root')?.append(button)
