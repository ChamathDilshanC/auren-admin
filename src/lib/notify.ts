/**
 * @file notify.ts
 * @description Save and error notifications through the suiss/ui toast manager, with the copy
 * defined in the design system ("Look saved", "Product saved", or the API's error message).
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin
 */

import { toast } from "@/components/ui/toast";
import { describeError } from "@/lib/api/client";

/**
 * Shows a success toast.
 * @param title - For example "Look saved".
 * @param description - Optional detail line.
 */
export function notifySuccess(title: string, description?: string): void {
  toast.add({ title, description, type: "success" });
}

/**
 * Shows an error toast for a failed action.
 * @param title - What failed, for example "Could not save the look".
 * @param error - The caught error; its message becomes the description.
 */
export function notifyError(title: string, error: unknown): void {
  toast.add({ title, description: describeError(error), type: "error" });
}
