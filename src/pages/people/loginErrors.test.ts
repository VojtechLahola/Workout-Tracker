import { expect, it } from 'vitest'
import { fieldOf } from './loginErrors'

it('finds the field a message is about', () => {
  expect(fieldOf('That username is taken. Try another one.')).toBe('username')
  expect(fieldOf('There is already an account with that email. Log in instead.')).toBe('email')
  expect(fieldOf('That email or password is not right.')).toBe('password')
  expect(fieldOf('No connection. Check your internet and try again.')).toBeUndefined()
})
