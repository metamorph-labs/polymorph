---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

`OTPInput` takes a code that arrives whole, however it arrives, on every platform. A paste
already filled the cells from the first. Text the browser inserts in one step (a drop, the code a
keyboard's suggestion or autofill writes) was cut by the input's `maxlength` before its digits
were read, so `Code: 123-456` became nothing and a code inserted into cells that held digits lost
its end. The input has no `maxlength` now, every write is cut at `length`, and more than one digit
arriving at once replaces the code. On iOS a pasted or offered code was appended to the digits
the field held (`42` and `123456` became `421234`), and a new code pasted over a full one was
ignored; it now replaces them. On iOS and Android `onComplete` fires once, when the code becomes
full, as on the web: a full code replaced by another is not completed again.
