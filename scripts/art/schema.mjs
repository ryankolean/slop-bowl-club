// @ts-check
// Shared by build-manifest.mjs and lint.mjs.
// The subset of JSON Schema that kit.schema.json uses.
/** @param {any} schema @param {unknown} value @param {string} at @param {any} rootSchema @returns {string[]} */
export function validate(schema, value, at, rootSchema) {
  if (schema.$ref)
    return validate(rootSchema.$defs[schema.$ref.split("/").pop()], value, at, rootSchema);
  /** @type {string[]} */
  const errors = [];
  const t = schema.type;
  if (t === "object" && (typeof value !== "object" || value === null || Array.isArray(value)))
    return [`${at} must be an object`];
  if (t === "array" && !Array.isArray(value)) return [`${at} must be an array`];
  if (t === "string" && typeof value !== "string") return [`${at} must be a string`];
  if (t === "boolean" && typeof value !== "boolean") return [`${at} must be a boolean`];
  if (t === "integer" && !Number.isInteger(value)) return [`${at} must be an integer`];
  if (t === "number" && (typeof value !== "number" || !Number.isFinite(value)))
    return [`${at} must be a number`];
  if (schema.enum && !schema.enum.includes(value))
    return [`${at} must be one of ${schema.enum.join(", ")}`];
  if (typeof value === "string") {
    if (schema.minLength && value.length < schema.minLength) errors.push(`${at} is too short`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value))
      errors.push(`${at} must match ${schema.pattern}`);
  }
  if (typeof value === "number" && schema.minimum !== undefined && value < schema.minimum) {
    errors.push(`${at} must be at least ${schema.minimum}`);
  }
  const { exclusiveMinimum: above } = schema;
  if (typeof value === "number" && above !== undefined && value <= above)
    errors.push(`${at} must be above ${above}`);
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems)
      errors.push(`${at} needs at least ${schema.minItems} items`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems)
      errors.push(`${at} allows at most ${schema.maxItems} items`);
    if (schema.items)
      value.forEach((v, i) => errors.push(...validate(schema.items, v, `${at}[${i}]`, rootSchema)));
  } else if (t === "object" && value && typeof value === "object") {
    const obj = /** @type {Record<string, unknown>} */ (value);
    for (const key of schema.required ?? [])
      if (!(key in obj)) errors.push(`${at}.${key} is required`);
    for (const [key, v] of Object.entries(obj)) {
      const sub = schema.properties?.[key];
      if (sub) errors.push(...validate(sub, v, `${at}.${key}`, rootSchema));
      else if (schema.additionalProperties === false) errors.push(`${at}.${key} is not allowed`);
    }
  }
  return errors;
}
