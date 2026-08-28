/**
 * Guard for Radix Dialog + Radix Select compatibility.
 * When a Select dropdown is open inside a Dialog, clicking on a Select item
 * triggers Dialog's onInteractOutside which closes the Dialog.
 * This helper prevents that by checking if the click target is inside a Select portal.
 */
export function preventSelectDismiss(e: Event) {
  const target = e.target as HTMLElement;
  // Radix Select portals use [data-radix-popper-content-wrapper] or [role="listbox"]
  if (target.closest('[data-radix-popper-content-wrapper], [role="listbox"]')) {
    e.preventDefault();
  }
}
