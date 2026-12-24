const KEY = 'starbud.2'
function read(store) {
  try {
    const value = JSON.parse(store.get(KEY) || '{}')
    if (value && Array.isArray(value.records)) return value
  } catch (_) {}
  return { records: [], muted: false }
}
function save(store, data) {
  try {
    store.set(KEY, JSON.stringify(data))
    return true
  } catch (_) {
    return false
  }
}
function record(data, result) {
  data.records.push(result)
  data.records.sort((a, b) => b.wave - a.wave || b.damage - a.damage)
  data.records = data.records.slice(0, 10)
  data.lastLog = result.log
  return data.records.indexOf(result) + 1
}
module.exports = { read, save, record }
