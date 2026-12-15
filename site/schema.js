// Draft 2020-12. Export the same document the importer evaluates.
const planSchema = (() => {
  const text = { type: 'string', minLength: 1 },
    count = { type: 'integer', minimum: 0, maximum: 99999 }
  const id = { ...text, pattern: '^[a-z][a-z0-9_-]{0,59}$' }
  const list = (items, minItems = 0, maxItems = 500) => ({
    type: 'array',
    items,
    minItems,
    maxItems,
  })
  const record = (properties, required = Object.keys(properties)) => ({
    type: 'object',
    properties,
    required,
    additionalProperties: false,
  })
  const dict = (additionalProperties) => ({
    type: 'object',
    propertyNames: id,
    additionalProperties,
  })
  const resource = record(
    {
      title: text,
      url: { ...text, pattern: '^https://' },
      type: text,
      topic: text,
      priority: text,
      rating: text,
      difficulty: text,
      cost: text,
      id,
    },
    ['title', 'url', 'type', 'topic', 'priority', 'rating', 'difficulty'],
  )
  const day = record(
    {
      id,
      focus: text,
      lesson: id,
      tip: text,
      puzzles: dict(count),
      minutes: count,
      games: count,
      reviews: count,
      lessons: count,
    },
    ['focus', 'lesson', 'tip', 'puzzles', 'minutes', 'games', 'reviews'],
  )
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Elo Tracker training plan',
    ...record(
      {
        version: { const: 1 },
        id,
        start: { ...text, pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' },
        rating: count,
        target: count,
        stretch: count,
        objective: text,
        title: text,
        phase: text,
        week: count,
        topics: list(id),
        checks: list(text),
        resources: dict(resource),
        days: list(day, 7, 28),
        control: { enum: ['10+5', '15+10'] },
      },
      [
        'version',
        'start',
        'rating',
        'target',
        'stretch',
        'objective',
        'resources',
        'days',
      ],
    ),
  }
})()
// Evaluate only the keywords in the bundled schema. Imported data never supplies code or schemas.
function assertSchema(value, rule = planSchema, path = 'plan') {
  const requireValid = (ok, why) => check(ok, path + ' ' + why)
  if ('const' in rule)
    requireValid(value === rule.const, 'must equal ' + rule.const)
  if (rule.enum)
    requireValid(rule.enum.includes(value), 'has an unsupported value')
  switch (rule.type) {
    case 'integer':
      requireValid(
        Number.isInteger(value) &&
          value >= rule.minimum &&
          value <= rule.maximum,
        'must be a nonnegative integer up to ' + rule.maximum,
      )
      break
    case 'string':
      requireValid(
        typeof value === 'string' &&
          value.trim().length >= rule.minLength &&
          (!rule.pattern || new RegExp(rule.pattern).test(value)),
        'is missing or invalid',
      )
      break
    case 'array':
      requireValid(
        Array.isArray(value) &&
          value.length >= rule.minItems &&
          value.length <= rule.maxItems,
        'requires ' + rule.minItems + '–' + rule.maxItems + ' items',
      )
      value.forEach((v, j) => assertSchema(v, rule.items, path + '[' + j + ']'))
      break
    case 'object':
      requireValid(
        value && Object.getPrototypeOf(value) === Object.prototype,
        'must be an object',
      )
      for (const key of rule.required || [])
        requireValid(Object.hasOwn(value, key), 'requires ' + key)
      for (const [key, v] of Object.entries(value)) {
        requireValid(!(key in Object.prototype), 'has an invalid key')
        if (rule.propertyNames)
          assertSchema(key, rule.propertyNames, path + ' key')
        const sub = rule.properties?.[key] ?? rule.additionalProperties
        requireValid(sub, 'has unknown field ' + key)
        assertSchema(v, sub, path + '.' + key)
      }
  }
}
