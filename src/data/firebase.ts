import type { Backend } from './backend'
import type { FirebaseConfig } from './config'

export function createFirebaseBackend(_config: FirebaseConfig, _options: { emulator?: boolean } = {}): Backend {
  throw new Error('Not built yet')
}
