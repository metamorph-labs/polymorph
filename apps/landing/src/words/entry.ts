import { plural } from '../format'

/** The words of the pages that make or open an account. */

export const ENTRY = {
  password: {
    show: 'Show the password',
    strength: {
      label: 'Password strength',
      levels: ['Type a password', 'Too easy to guess', 'Fair', 'Good', 'Strong'] as const,
      says: (level: string) => `Password strength: ${level}`,
    },
    hints: {
      length: 'At least 10 characters',
      mixed: 'Upper and lower case letters',
      digit: 'A number',
      symbol: 'A symbol, such as ! or #',
    },
    met: 'Done',
    open: 'Still to do',
  },
  provider: {
    google: 'Continue with Google',
    dialog: {
      title: 'A stand-in for Google',
      description:
        'This demonstration contacts nobody. Pressing the button below signs you in as a made-up person, as a real provider would after you agreed.',
      as: (name: string, email: string) => `Continue as ${name} (${email})`,
      cancel: 'Go back',
    },
    name: 'Robin Vale',
    email: 'robin.vale@example.com',
  },
  or: 'or',
  signUp: {
    title: 'Make your account',
    description: 'Free for five invoices a month. No card.',
    plan: (name: string) => `You picked ${name}: 30 days at no charge, and no card is asked for.`,
    fields: {
      name: { label: 'Your name', missing: 'Enter your name, as it should appear on an invoice' },
      email: {
        label: 'Email address',
        description: 'We send a six-digit code to confirm it.',
        missing: 'Enter your email address',
        invalid: 'Enter an email address in the form name@example.com',
        taken: 'An account already uses this address. Sign in instead',
      },
      password: {
        label: 'Password',
        missing: 'Choose a password',
        short: 'Use at least 10 characters',
        weak: 'This password is too easy to guess. Avoid common words',
      },
      terms: {
        label: 'I agree to the terms of service and the privacy policy',
        missing: 'Agree to the terms to make an account',
        read: 'Read them:',
        terms: 'terms of service',
        privacy: 'privacy policy',
      },
    },
    summary: (count: number) => `The account cannot be made yet: ${plural(count, 'thing')} to fix`,
    submit: 'Create account',
    have: 'Already have an account?',
    signIn: 'Sign in',
    back: 'Back to the site',
  },
  verify: {
    title: 'Enter the code',
    description: (email: string) =>
      `We sent six digits to ${email}. The code is good for fifteen minutes.`,
    demo: {
      title: 'Nothing is sent in this demonstration',
      body: (code: string) => `Your code is ${code}.`,
      copy: 'Copy the code',
      copied: 'Code copied',
    },
    code: 'Six-digit code',
    wrong: 'That is not the code. Check the digits, or send a new code',
    submit: 'Confirm',
    resend: 'Send a new code',
    resent: 'A new code is on its way',
    change: 'Use another address',
    expires: 'Time left for this code',
    expired: 'This code has run out. Send a new one',
  },
  signIn: {
    title: 'Sign in to Fennel',
    description: 'Good to see you again.',
    fields: {
      email: { label: 'Email address', missing: 'Enter your email address' },
      password: { label: 'Password', missing: 'Enter your password', forgot: 'Forgot password?' },
    },
    wrong: {
      title: 'That email and password do not match',
      body: 'Check both and try again, or reset the password.',
    },
    providerOnly: {
      title: 'This account signs in with Google',
      body: 'It has no password. Use the button below.',
    },
    submit: 'Sign in',
    demo: {
      title: 'Just looking?',
      body: 'Open the account of Marta Osei, a made-up illustrator with eighteen months of invoices.',
      action: 'Sign in as Marta',
    },
    none: 'New to Fennel?',
    signUp: 'Make an account',
    back: 'Back to the site',
    reset: {
      trigger: 'Reset the demo',
      title: 'Reset the demo?',
      description:
        'Every account made in this browser is removed, and Marta’s account goes back to how it started. This cannot be undone.',
      confirm: 'Reset the demo',
      done: 'The demo is back to how it started',
    },
    welcome: (name: string) => `Signed in as ${name}`,
  },
  reset: {
    title: 'Reset your password',
    description: 'Enter the address of your account and we send a code to it.',
    email: {
      label: 'Email address',
      missing: 'Enter your email address',
      unknown: 'No account in this browser uses that address',
    },
    providerOnly: 'That account signs in with Google and has no password to reset',
    send: 'Send the code',
    step2: {
      title: 'Choose a new password',
      description: (email: string) => `Enter the code we sent to ${email}, then a new password.`,
    },
    newPassword: 'New password',
    submit: 'Change password',
    done: 'Password changed. You are signed in',
    back: 'Back to sign in',
  },
}
