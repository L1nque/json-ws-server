import { faker } from '@faker-js/faker';

/**
 * Replaces placeholders in a template string with actual values.
 *
 * Supported placeholders:
 * - `{{params.x}}`: Replaced by the corresponding value from the `params` object.
 * - `{{faker.x.y}}`: Replaced by invoking the corresponding faker.js function.
 *   e.g., `{{faker.internet.email}}` becomes a random email.
 *
 * @param {string} template - The string template containing placeholders.
 * @param {Record<string, any>} params - Object providing values for `{{params.x}}` placeholders.
 * @returns {string} The template string with all placeholders replaced.
 */
export function applyPlaceholders(template: string, params: Record<string, any>): string {
  return template.replace(/\{\{(.+?)\}\}/g, (match, key: string) => {
    const trimmedKey = key.trim();

    // Handle {{params.x}}
    if (trimmedKey.startsWith('params.')) {
      const paramKey = trimmedKey.substring('params.'.length);
      return String(params[paramKey] ?? '');
    }

    // Handle {{faker.x.y}}
    if (trimmedKey.startsWith('faker.')) {
      const fakerPath = trimmedKey.substring('faker.'.length);
      const pathParts = fakerPath.split('.');

      try {
        let current: unknown = faker;

        for (const part of pathParts) {
          if (typeof current !== 'object' || current === null) {
            current = undefined;
            break;
          }

          current = (current as Record<string, unknown>)[part];
        }

        const func = current;

        if (typeof func === 'function') {
          return String(func());
        }
      } catch (error) {
        console.error(`Error executing faker function for: {{${trimmedKey}}}`, error);
        return '';
      }
      
      console.warn(`Could not find a valid faker function for: {{${trimmedKey}}}`);
      return '';
    }

    return match;
  });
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
