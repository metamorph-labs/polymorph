/**
 * Why `polymorph init` wrote nothing: a refusal `run` prints as one message,
 * exiting 1. It is in a module of its own because the web app (`init.ts`) and
 * the native one (`init-native.ts`) both throw it, and `init.ts` calls the
 * native one.
 */
export class InitError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InitError'
  }
}
