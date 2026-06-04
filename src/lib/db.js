import Dexie from 'dexie'

const db = new Dexie('parapin')

db.version(1).stores({
  messages: '++id, sessionId, role, timestamp',
  transactions: '++id, type, amount, category, date',
  sessions: '++id, title, createdAt, updatedAt',
  settings: 'key'
})

export default db
