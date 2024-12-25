export function validateJson(value: string): { isValid: boolean; error?: string } {
    try {
      JSON.parse(value);
      return { isValid: true };
    } catch (error) {
      return {
        isValid: false,
        error: error instanceof Error ? error.message : "Invalid JSON",
      };
    }
  }
  
  export function formatJson(value: string): string {
    try {
      return JSON.stringify(JSON.parse(value), null, 3);
    } catch {
      return value;
    }
  }