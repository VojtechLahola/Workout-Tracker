import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import {
  collection, deleteDoc, deleteField, doc, getDoc, getDocs, query, setDoc, updateDoc, where, writeBatch, type Firestore,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

// Ann and Ben are friends. Cat asked Ann. Dan is a stranger. Eve is Ann's friend but does not share.
const profile = (username: string, share = true) => ({ name: username, username, share, createdAt: 1 })
const workout = (id = 'w1') => ({ id, name: 'Push', createdAt: 1, items: [{ exerciseId: 'bench', sets: 3, reps: 8 }] })
const log = (date = '2026-12-01') => ({
  date, workoutId: 'w1', name: 'Push', items: workout().items,
  entries: { bench: { weight: 62.5, target: 8, sets: [{ reps: 8, done: true }] } },
})
const request = (from: string, to: string) => ({ users: [from, to].sort(), from, status: 'pending', createdAt: 1 })

let env: RulesTestEnvironment
const as = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore
const nobody = () => env.unauthenticatedContext().firestore() as unknown as Firestore

function signUp(db: Firestore, uid: string, username: string, data: object = profile(username)) {
  const batch = writeBatch(db)
  batch.set(doc(db, 'usernames', username), { uid })
  batch.set(doc(db, 'profiles', uid), data)
  return batch.commit()
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-nextload-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(() => env?.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore
    for (const uid of ['ann', 'ben', 'cat', 'dan', 'eve']) {
      await signUp(db, uid, `${uid}_1`, profile(`${uid}_1`, uid !== 'eve'))
      await setDoc(doc(db, 'users', uid), { theme: 'forest' })
      await setDoc(doc(db, 'users', uid, 'workouts', 'w1'), workout())
      await setDoc(doc(db, 'users', uid, 'logs', '2026-12-01'), log())
    }
    await setDoc(doc(db, 'friendships', 'ann_ben'), { ...request('ann', 'ben'), status: 'accepted' })
    await setDoc(doc(db, 'friendships', 'ann_cat'), request('cat', 'ann'))
    await setDoc(doc(db, 'friendships', 'ann_eve'), { ...request('ann', 'eve'), status: 'accepted' })
  })
})

describe('profiles and usernames', () => {
  it('can be opened by signed-in people, not listed', async () => {
    await assertSucceeds(getDoc(doc(as('dan'), 'profiles', 'ann')))
    await assertSucceeds(getDoc(doc(as('dan'), 'usernames', 'ann_1')))
    await assertSucceeds(getDoc(doc(as('dan'), 'usernames', 'free')))
    await assertFails(getDoc(doc(nobody(), 'profiles', 'ann')))
    await assertFails(getDoc(doc(nobody(), 'usernames', 'ann_1')))
    await assertFails(getDocs(collection(as('dan'), 'profiles')))
    await assertFails(getDocs(collection(as('dan'), 'usernames')))
  })

  it('are created together', async () => {
    await assertSucceeds(signUp(as('new'), 'new', 'new_1'))
    await assertFails(setDoc(doc(as('new2'), 'profiles', 'new2'), profile('new_2')))
    await assertFails(setDoc(doc(as('new2'), 'usernames', 'new_2'), { uid: 'new2' }))
  })

  it('must agree with each other', async () => {
    const db = as('new')
    const batch = writeBatch(db)
    batch.set(doc(db, 'usernames', 'new_1'), { uid: 'new' })
    batch.set(doc(db, 'profiles', 'new'), profile('other'))
    await assertFails(batch.commit())
    await assertFails(signUp(as('new'), 'someone', 'new_1'))
    await assertFails(setDoc(doc(as('ann'), 'usernames', 'second'), { uid: 'ann' }))
  })

  it('do not let you take the username of someone else', async () => {
    await assertFails(signUp(as('new'), 'new', 'ann_1'))
    await assertFails(setDoc(doc(as('new'), 'profiles', 'new'), profile('ann_1')))
    await assertFails(setDoc(doc(as('dan'), 'usernames', 'ann_1'), { uid: 'dan' }))
    await assertFails(deleteDoc(doc(as('dan'), 'usernames', 'ann_1')))
  })

  it('check every field', async () => {
    const bad: object[] = [
      { ...profile('new_1'), name: '' }, { ...profile('new_1'), name: 'x'.repeat(41) }, { ...profile('new_1'), share: 'yes' },
      { ...profile('new_1'), createdAt: 'now' }, { ...profile('new_1'), email: 'a@b.c' }, { username: 'new_1' },
    ]
    for (const data of bad) await assertFails(signUp(as('new'), 'new', 'new_1', data))
    for (const username of ['ab', 'Upper', 'with-dash', 'x'.repeat(21)]) await assertFails(signUp(as('new'), 'new', username))
    await assertSucceeds(signUp(as('new'), 'new', 'new_1', { ...profile('new_1'), name: 'x'.repeat(40) }))
  })

  it('let the owner change the name and sharing only', async () => {
    await assertSucceeds(updateDoc(doc(as('ann'), 'profiles', 'ann'), { name: 'Anna', share: false }))
    await assertFails(updateDoc(doc(as('ann'), 'profiles', 'ann'), { username: 'free' }))
    await assertFails(updateDoc(doc(as('ann'), 'profiles', 'ann'), { createdAt: 2 }))
    await assertFails(updateDoc(doc(as('ann'), 'profiles', 'ann'), { name: deleteField() }))
    await assertFails(updateDoc(doc(as('ben'), 'profiles', 'ann'), { name: 'Hacked' }))
  })

  it('are deleted together, by the owner', async () => {
    const remove = (db: Firestore) => {
      const batch = writeBatch(db)
      batch.delete(doc(db, 'usernames', 'ann_1'))
      batch.delete(doc(db, 'profiles', 'ann'))
      return batch.commit()
    }
    await assertFails(deleteDoc(doc(as('ann'), 'usernames', 'ann_1')))
    await assertFails(deleteDoc(doc(as('ann'), 'profiles', 'ann')))
    await assertFails(remove(as('ben')))
    await assertSucceeds(remove(as('ann')))
  })
})

describe('private data', () => {
  it('belongs to its owner', async () => {
    const db = as('ann')
    await assertSucceeds(getDoc(doc(db, 'users', 'ann')))
    await assertSucceeds(setDoc(doc(db, 'users', 'ann'), { theme: 'light', week: Array(7).fill(null), startWeights: { bench: 20 } }))
    await assertSucceeds(getDocs(collection(db, 'users/ann/workouts')))
    await assertSucceeds(setDoc(doc(db, 'users/ann/workouts/w2'), workout('w2')))
    await assertSucceeds(deleteDoc(doc(db, 'users/ann/workouts/w1')))
    await assertSucceeds(setDoc(doc(db, 'users/ann/logs/2026-12-02'), log('2026-12-02')))
    await assertSucceeds(deleteDoc(doc(db, 'users/ann/logs/2026-12-01')))
  })

  it('is closed to a friend, a stranger and visitors', async () => {
    for (const db of [as('ben'), as('dan'), nobody()]) {
      await assertFails(getDoc(doc(db, 'users', 'ann')))
      await assertFails(setDoc(doc(db, 'users', 'ann'), { theme: 'light' }))
      await assertFails(getDoc(doc(db, 'users/ann/workouts/w1')))
      await assertFails(getDocs(collection(db, 'users/ann/workouts')))
      await assertFails(setDoc(doc(db, 'users/ann/workouts/w1'), workout()))
      await assertFails(setDoc(doc(db, 'users/ann/logs/2026-12-01'), log()))
      await assertFails(deleteDoc(doc(db, 'users/ann/logs/2026-12-01')))
    }
  })

  it('has checked types and sizes', async () => {
    const db = as('ann')
    for (const bad of [{ theme: 'pink' }, { week: [null] }, { week: 'x' }, { startWeights: [] }, { extra: 1 }]) {
      await assertFails(setDoc(doc(db, 'users', 'ann'), bad))
    }
    const items = (n: number) => Array(n).fill(workout().items[0])
    await assertSucceeds(setDoc(doc(db, 'users/ann/workouts/w1'), { ...workout(), items: items(40) }))
    for (const bad of [{ items: items(41) }, { items: {} }, { id: 'other' }, { name: '' }, { name: 'x'.repeat(61) }, { createdAt: 'x' }, { extra: 1 }]) {
      await assertFails(setDoc(doc(db, 'users/ann/workouts/w1'), { ...workout(), ...bad }))
    }
    for (const bad of [{ date: '2026-12-03' }, { items: items(41) }, { entries: [] }, { workoutId: 5 }, { name: 1 }, { extra: 1 }]) {
      await assertFails(setDoc(doc(db, 'users/ann/logs/2026-12-01'), { ...log(), ...bad }))
    }
    await assertFails(setDoc(doc(db, 'users/ann/logs/today'), log('today')))
  })
})

describe('logs of a friend', () => {
  const canRead = async (reader: string, owner: string) => {
    await assertSucceeds(getDoc(doc(as(reader), 'users', owner, 'logs', '2026-12-01')))
    await assertSucceeds(getDocs(collection(as(reader), 'users', owner, 'logs')))
  }
  const cannotRead = async (db: Firestore, owner: string) => {
    await assertFails(getDoc(doc(db, 'users', owner, 'logs', '2026-12-01')))
    await assertFails(getDocs(collection(db, 'users', owner, 'logs')))
  }
  it('are open to an accepted friend, both ways', async () => {
    await canRead('ben', 'ann')
    await canRead('ann', 'ben')
  })
  it('are closed to a stranger and to visitors', async () => {
    await cannotRead(as('dan'), 'ann')
    await cannotRead(nobody(), 'ann')
  })
  it('are closed while the request is pending, both ways', async () => {
    await cannotRead(as('cat'), 'ann')
    await cannotRead(as('ann'), 'cat')
  })
  it('are closed when the owner does not share', async () => {
    await cannotRead(as('ann'), 'eve')
    await canRead('eve', 'ann')
  })
  it('close when sharing stops or the friendship ends', async () => {
    await updateDoc(doc(as('ann'), 'profiles', 'ann'), { share: false })
    await cannotRead(as('ben'), 'ann')
    await deleteDoc(doc(as('ann'), 'friendships', 'ann_ben'))
    await cannotRead(as('ann'), 'ben')
  })
})

describe('friendships', () => {
  const ref = (db: Firestore, id: string) => doc(db, 'friendships', id)

  it('can be read by the two people only', async () => {
    await assertSucceeds(getDoc(ref(as('ben'), 'ann_ben')))
    await assertFails(getDoc(ref(as('dan'), 'ann_ben')))
    const of = (reader: string, uid: string) => getDocs(query(collection(as(reader), 'friendships'), where('users', 'array-contains', uid)))
    expect((await assertSucceeds(of('ann', 'ann'))).size).toBe(3)
    await assertFails(of('dan', 'ann'))
    await assertFails(getDocs(collection(as('ann'), 'friendships')))
  })

  it('start as a request from yourself', async () => {
    const good = request('dan', 'ann')
    const bad: [string, object][] = [
      ['dan_ann', { ...good, users: ['dan', 'ann'] }],
      ['ann_dan', { ...good, status: 'accepted' }],
      ['ann_dan', { ...good, from: 'ann' }],
      ['ann_dan', { ...good, extra: 1 }],
      ['ann_dan', { ...good, createdAt: 'x' }],
      ['ann_dan', { ...good, users: ['ann', 'dan', 'eve'] }],
      ['ben_cat', request('ben', 'cat')],
      ['dan_dan', { ...good, users: ['dan', 'dan'] }],
      ['dan_ghost', request('dan', 'ghost')],
    ]
    for (const [id, data] of bad) await assertFails(setDoc(ref(as('dan'), id), data))
    await assertSucceeds(setDoc(ref(as('dan'), 'ann_dan'), good))
  })

  it('are accepted by the other person only', async () => {
    await assertFails(updateDoc(ref(as('cat'), 'ann_cat'), { status: 'accepted' }))
    await assertFails(updateDoc(ref(as('dan'), 'ann_cat'), { status: 'accepted' }))
    await assertFails(updateDoc(ref(as('ann'), 'ann_cat'), { status: 'accepted', from: 'ann' }))
    await assertFails(updateDoc(ref(as('ann'), 'ann_cat'), { status: 'other' }))
    await assertSucceeds(updateDoc(ref(as('ann'), 'ann_cat'), { status: 'accepted' }))
    await assertFails(updateDoc(ref(as('ann'), 'ann_cat'), { status: 'pending' }))
  })

  it('can be deleted by either person', async () => {
    await assertFails(deleteDoc(ref(as('dan'), 'ann_cat')))
    await assertSucceeds(deleteDoc(ref(as('cat'), 'ann_cat')))
    await assertSucceeds(deleteDoc(ref(as('ben'), 'ann_ben')))
  })
})

it('denies everything else', async () => {
  await assertFails(getDoc(doc(as('ann'), 'other/x')))
  await assertFails(setDoc(doc(as('ann'), 'other/x'), { a: 1 }))
  await assertFails(setDoc(doc(as('ann'), 'users/ann/other/x'), { a: 1 }))
})

describe('admins', () => {
  const block = (by: string) => ({ by, createdAt: 1 })
  const rename = (db: Firestore, uid: string, from: string, to: string, name = to) => {
    const batch = writeBatch(db)
    batch.set(doc(db, 'usernames', to), { uid })
    batch.delete(doc(db, 'usernames', from))
    batch.update(doc(db, 'profiles', uid), { name, username: to })
    return batch.commit()
  }
  beforeEach(() => env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore
    await setDoc(doc(db, 'admins', 'ann'), {})
    await setDoc(doc(db, 'admins', 'eve'), {})
  }))

  it('are never made by the site', async () => {
    await assertFails(setDoc(doc(as('dan'), 'admins', 'dan'), {}))
    await assertFails(setDoc(doc(as('ann'), 'admins', 'dan'), {}))
    await assertFails(getDoc(doc(as('dan'), 'admins', 'ann')))
    await assertSucceeds(getDoc(doc(as('dan'), 'admins', 'dan')))
  })
  it('see everyone, others do not', async () => {
    await assertSucceeds(getDocs(collection(as('ann'), 'profiles')))
    await assertSucceeds(getDocs(collection(as('ann'), 'blocks')))
    await assertFails(getDocs(collection(as('dan'), 'profiles')))
    await assertFails(getDocs(collection(as('dan'), 'blocks')))
  })
  it('do not see private data', async () => {
    await assertFails(getDoc(doc(as('ann'), 'users', 'dan')))
    await assertFails(getDocs(collection(as('ann'), 'users', 'dan', 'logs')))
  })
  it('rename people, others do not', async () => {
    await assertFails(rename(as('cat'), 'dan', 'dan_1', 'daniel'))
    await assertSucceeds(rename(as('ann'), 'dan', 'dan_1', 'daniel'))
    await assertSucceeds(updateDoc(doc(as('ann'), 'profiles', 'dan'), { name: 'Daniel' }))
    await assertFails(rename(as('ann'), 'dan', 'daniel', 'ben_1'))
    await assertFails(updateDoc(doc(as('ann'), 'profiles', 'dan'), { share: false }))
    await assertFails(updateDoc(doc(as('ann'), 'profiles', 'dan'), { username: 'other' }))
    await assertFails(deleteDoc(doc(as('ann'), 'usernames', 'ben_1')))
  })
  it('block people, but not each other', async () => {
    await assertFails(setDoc(doc(as('cat'), 'blocks', 'dan'), block('cat')))
    await assertFails(setDoc(doc(as('ann'), 'blocks', 'eve'), block('ann')))
    await assertFails(setDoc(doc(as('ann'), 'blocks', 'ann'), block('ann')))
    await assertSucceeds(setDoc(doc(as('ann'), 'blocks', 'ben'), block('ann')))
    const ben = as('ben')
    await assertSucceeds(getDoc(doc(ben, 'blocks', 'ben')))
    await assertFails(setDoc(doc(ben, 'users', 'ben', 'logs', '2026-12-02'), log('2026-12-02')))
    await assertFails(updateDoc(doc(ben, 'profiles', 'ben'), { name: 'B' }))
    await assertFails(getDoc(doc(ben, 'profiles', 'ann')))
    await assertFails(getDocs(collection(ben, 'users', 'ann', 'logs')))
    await assertFails(deleteDoc(doc(ben, 'blocks', 'ben')))
    await assertSucceeds(getDocs(collection(ben, 'users', 'ben', 'logs')))
    await assertSucceeds(deleteDoc(doc(ben, 'users', 'ben', 'logs', '2026-12-01')))
    await assertSucceeds(deleteDoc(doc(as('ann'), 'blocks', 'ben')))
    await assertSucceeds(updateDoc(doc(ben, 'profiles', 'ben'), { name: 'B' }))
  })
})

describe('offensive names', () => {
  it.each(['fuck_you', 'sh1t', 'k0k0t_1', 'nazi_88'])('refuses the username %s', async (username) => {
    await assertFails(signUp(as('new'), 'new', username, { ...profile(username), name: 'New' }))
  })
  it.each(['Big Shit', 'F.U.C.K', 'čurák', 'Adolf Hitler'])('refuses the name %s', async (name) => {
    await assertFails(updateDoc(doc(as('dan'), 'profiles', 'dan'), { name }))
  })
  it.each(['Nazir', 'Takeshita', 'Vojtěch Novák', 'Dick', 'Picasso'])('allows the name %s', async (name) => {
    await assertSucceeds(updateDoc(doc(as('dan'), 'profiles', 'dan'), { name }))
  })
})

describe('measurements', () => {
  const path = 'users/ann/measurements/2026-12-01'
  const day = { date: '2026-12-01', weight: 80.5 }
  it('are only for their owner, also with friends', async () => {
    await assertSucceeds(setDoc(doc(as('ann'), path), { ...day, waist: 82, chest: 100, hips: 95, arm: 35, thigh: 55 }))
    await assertSucceeds(getDocs(collection(as('ann'), 'users/ann/measurements')))
    for (const db of [as('ben'), as('dan'), nobody()]) {
      await assertFails(getDoc(doc(db, path)))
      await assertFails(getDocs(collection(db, 'users/ann/measurements')))
      await assertFails(setDoc(doc(db, path), day))
      await assertFails(deleteDoc(doc(db, path)))
    }
    await assertSucceeds(deleteDoc(doc(as('ann'), path)))
  })
  it('have checked values', async () => {
    for (const bad of [{ date: '2026-12-01' }, { weight: 80 }, { ...day, date: '2026-12-02' }, { ...day, weight: 0 }, { ...day, weight: '80' }, { ...day, waist: 501 }, { ...day, mood: 1 }]) {
      await assertFails(setDoc(doc(as('ann'), path), bad))
    }
  })
})

describe('shared workouts', () => {
  const share = (over = {}) => ({ workoutId: 'w1', owner: 'ann', by: 'ann_1', name: 'Push', items: workout().items, createdAt: 1, ...over })
  const byAnn = () => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore() as unknown as Firestore, 'shared/s1'), share()))

  it('are open to everyone with the link, but only the owner can list them', async () => {
    await assertSucceeds(setDoc(doc(as('ann'), 'shared/s1'), share()))
    for (const db of [as('dan'), nobody()]) {
      await assertSucceeds(getDoc(doc(db, 'shared/s1')))
      await assertSucceeds(getDoc(doc(db, 'shared/missing')))
      await assertFails(getDocs(collection(db, 'shared')))
      await assertFails(getDocs(query(collection(db, 'shared'), where('owner', '==', 'ann'))))
    }
    await assertSucceeds(getDocs(query(collection(as('ann'), 'shared'), where('owner', '==', 'ann'))))
  })
  it('can only be changed by the owner, under their own name', async () => {
    await byAnn()
    await assertSucceeds(setDoc(doc(as('ann'), 'shared/s1'), share({ name: 'Push 2' })))
    await assertFails(setDoc(doc(as('dan'), 'shared/s1'), share({ owner: 'dan', by: 'dan_1' })))
    await assertFails(setDoc(doc(as('dan'), 'shared/s2'), share()))
    await assertFails(deleteDoc(doc(as('dan'), 'shared/s1')))
    await assertFails(setDoc(doc(nobody(), 'shared/s2'), share()))
    for (const bad of [{ by: 'Someone else' }, { name: '' }, { name: 'fuck' }, { items: [] }, { items: Array(41).fill(1) }, { items: 'x' }, { extra: 1 }]) {
      await assertFails(setDoc(doc(as('ann'), 'shared/s2'), share(bad)))
    }
    await assertSucceeds(deleteDoc(doc(as('ann'), 'shared/s1')))
  })
  it('are hidden when the owner is blocked', async () => {
    await byAnn()
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore() as unknown as Firestore, 'blocks/ann'), { by: 'x', createdAt: 1 }))
    await assertFails(getDoc(doc(nobody(), 'shared/s1')))
    await assertFails(setDoc(doc(as('ann'), 'shared/s2'), share()))
    await assertSucceeds(deleteDoc(doc(as('ann'), 'shared/s1')))
  })
})

describe('profile pictures', () => {
  const photo = (n = 12_000) => `data:image/jpeg;base64,${'A'.repeat(n)}`
  const ann = (uid: string) => doc(as(uid), 'profiles', 'ann')
  it('are set and removed by their owner', async () => {
    await assertSucceeds(updateDoc(ann('ann'), { photo: photo(39_000) }))
    await assertSucceeds(updateDoc(ann('ann'), { name: 'Anna' }))
    await assertFails(updateDoc(ann('ben'), { photo: photo() }))
    await assertFails(updateDoc(ann('ben'), { photo: deleteField() }))
    await assertSucceeds(updateDoc(ann('ann'), { photo: deleteField() }))
  })
  it('are small JPEG files, never an address', async () => {
    for (const bad of [photo(40_001), 'https://example.com/a.jpg', 'data:image/svg+xml;base64,AAAA', 'data:text/html;base64,AAAA', `${photo(4)}"`, '', 5]) {
      await assertFails(updateDoc(ann('ann'), { photo: bad }))
    }
  })
  it('can be removed by an admin, not chosen', async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore() as unknown as Firestore, 'admins/dan'), {}))
    await updateDoc(ann('ann'), { photo: photo() })
    await assertSucceeds(updateDoc(ann('dan'), { name: 'Renamed' }))
    await assertFails(updateDoc(ann('dan'), { photo: photo(8) }))
    await assertSucceeds(updateDoc(ann('dan'), { photo: deleteField() }))
    await assertFails(updateDoc(ann('dan'), { photo: photo(8) }))
  })
})

describe('own exercises', () => {
  const own = (over = {}) => ({ id: 'own-1', name: 'Sled push', muscle: 'Legs', equipment: 'machine', weighted: true, unit: 'reps', step: 5, createdAt: 1, hidden: false, ...over })
  const at = (uid: string) => doc(as(uid), 'users', 'ann', 'exercises', 'own-1')

  it('belong to their owner', async () => {
    await assertSucceeds(setDoc(at('ann'), own()))
    await assertSucceeds(getDoc(at('ann')))
    await assertFails(getDoc(at('cat')))
    await assertFails(setDoc(at('cat'), own()))
    await assertSucceeds(deleteDoc(at('ann')))
  })
  it('have checked values', async () => {
    for (const bad of [{ id: 'squat' }, { name: '' }, { name: 'x'.repeat(61) }, { muscle: 'Nose' }, { unit: 'km' }, { step: 0 }, { hidden: 'no' }, { extra: 1 }]) {
      await assertFails(setDoc(at('ann'), own(bad)))
    }
  })
})

it('settings and logs accept the newer fields, with checked types', async () => {
  const db = as('ann')
  const save = (data: object) => setDoc(doc(db, 'users/ann'), data)
  await assertSucceeds(save({ theme: 'forest', notes: { squat: 'Seat at 4' }, rests: { squat: 180 }, steps: { squat: 2.5 }, goals: { squat: 140 } }))
  await assertFails(save({ notes: 'text' }))
  await assertSucceeds(setDoc(doc(db, 'users/ann/logs/2026-12-02'), { ...log('2026-12-02'), startedAt: 1, endedAt: 2 }))
  await assertFails(setDoc(doc(db, 'users/ann/logs/2026-12-02'), { ...log('2026-12-02'), startedAt: 'now' }))
})
