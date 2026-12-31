export function times(startTime = '', endTime = '') {
  const valid = value => typeof value === 'string' && (value === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(value))
  if (!valid(startTime) || !valid(endTime) || (endTime && (!startTime || endTime <= startTime))) throw Error('Invalid event times')
  return startTime || endTime ? {startTime, endTime} : {}
}
