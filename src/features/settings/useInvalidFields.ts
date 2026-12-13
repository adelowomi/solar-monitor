import { useState } from "react";

/**
 * Tracks which of a group's fields hold text that is not a valid value, so the
 * group can block its Save instead of sending a guess such as 0.
 */
export function useInvalidFields(): {
  hasInvalidFields: boolean;
  validityHandler: (fieldName: string) => (isValid: boolean) => void;
} {
  const [invalidFields, setInvalidFields] = useState<ReadonlySet<string>>(new Set());

  function validityHandler(fieldName: string) {
    return (isValid: boolean) => {
      setInvalidFields((current) => {
        if (isValid !== current.has(fieldName)) return current;
        const next = new Set(current);
        if (isValid) next.delete(fieldName);
        else next.add(fieldName);
        return next;
      });
    };
  }

  return { hasInvalidFields: invalidFields.size > 0, validityHandler };
}
