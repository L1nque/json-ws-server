import { placeholders } from "../placeholders";

export function applyPlaceholders(template: string, params: Record<string, any>): string {
  let result = template;

  // Replace {{params.x}} first
  result = result.replace(/\{\{params\.(.+?)\}\}/g, (_, key) => {
    return params[key] ?? "";
  });

  // Replace registered placeholders like {{now}}
  for (const [key, fn] of Object.entries(placeholders)) {
    const pattern = new RegExp(`\\{\\{${key}\\}\\}`, "g");
    result = result.replace(pattern, fn());
  }

  return result;
}

// Recursively apply placeholders for nested templates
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
  
  return template;
}
