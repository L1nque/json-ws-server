import { placeholders } from "../placeholders";

/**
 * Replaces placeholders in a template string with actual values.
 *
 * Supported placeholders:
 * - `{{params.x}}`: replaced by corresponding value from the `params` object.
 * - Registered global placeholders like `{{now}}`, replaced by functions from the `placeholders` map.
 *
 * @param {string} template - The string template containing placeholders.
 * @param {Record<string, any>} params - Object providing values for `{{params.x}}` placeholders.
 * @returns {string} The template string with all placeholders replaced.
 */
export function applyPlaceholders(template: string, params: Record<string, any>): string {
  let result = template;

  // Replace {{params.x}} placeholders with values from params object
  result = result.replace(/\{\{params\.(.+?)\}\}/g, (_, key) => {
    return params[key] ?? "";
  });

  // Replace registered placeholders like {{now}} using their functions
  for (const [key, fn] of Object.entries(placeholders)) {
    const pattern = new RegExp(`\\{\\{${key}\\}\\}`, "g");
    result = result.replace(pattern, fn());
  }

  return result;
}

/**
 * Recursively processes a payload template, applying placeholder replacements
 * to all strings nested inside objects or arrays.
 *
 * @param {any} template - The template payload which can be a string, object, or array.
 * @param {Record<string, any>} [params={}] - Parameters used to replace `{{params.x}}` placeholders.
 * @returns {any} A new object/array/string with all placeholders replaced recursively.
 */
export function buildPayload(template: any, params: Record<string, any> = {}): any {
  if (typeof template === "string") {
    return applyPlaceholders(template, params);
  }

  if (typeof template === "object" && template !== null) {
    const result: Record<string, any> = Array.isArray(template) ? [] : {};

    for (const key in template) {
      result[key] = buildPayload(template[key], params);
    }

    return result;
  }
  
  // Return non-object, non-string values unchanged (numbers, booleans, null, etc.)
  return template;
}
