export type LoginField = 'name' | 'username' | 'email' | 'password'

/** The field an answer from the server is about, so it can be shown there. Undefined when it is about none of them. */
export const fieldOf = (message: string): LoginField | undefined =>
  (['username', 'password', 'email'] as const).find((field) => message.toLowerCase().includes(field))
