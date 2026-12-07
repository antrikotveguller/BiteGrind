const ALWAYS_BLOCKED_SELECTOR = [
  'textarea',
  'select',
  '[contenteditable=""]',
  '[contenteditable="true"]',
  '[role="textbox"]',
  '[role="combobox"]',
  '[role="listbox"]',
  '[role="spinbutton"]',
].join(', ');

const ARROW_AND_ACTIVATION_SELECTOR = [
  '[role="slider"]',
  '[role="tab"]',
  '[role="menuitem"]',
].join(', ');

const ACTIVATION_ONLY_SELECTOR = [
  'button',
  'a[href]',
  'summary',
  '[role="button"]',
  '[role="link"]',
  '[role="checkbox"]',
  '[role="switch"]',
].join(', ');

function isArrowNavigationKey(event: KeyboardEvent): boolean {
  return (
    event.key === 'ArrowLeft' ||
    event.key === 'ArrowRight' ||
    event.key === 'ArrowUp' ||
    event.key === 'ArrowDown' ||
    event.key === 'Home' ||
    event.key === 'End' ||
    event.key === 'PageUp' ||
    event.key === 'PageDown'
  );
}

function isActivationKey(event: KeyboardEvent): boolean {
  return event.code === 'Space' || event.key === ' ' || event.key === 'Enter';
}

/**
 * Returns true when a keyboard event should be handled by the focused control
 * rather than global workspace shortcuts.
 *
 * Text-entry/select controls block all shortcuts. Toolbar buttons and links only
 * block native activation keys (Space / Enter) so editing shortcuts like S,
 * Delete, or Arrow frame-stepping keep working right after clicking a button.
 */
export function isInteractiveShortcutTarget(
  target: EventTarget | null,
  event?: KeyboardEvent
): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.isContentEditable) {
    return true;
  }
  if (target.closest(ALWAYS_BLOCKED_SELECTOR) !== null) {
    return true;
  }

  const inputEl = target.closest('input');
  if (inputEl instanceof HTMLInputElement) {
    const inputType = (inputEl.type || 'text').toLowerCase();
    if (inputType === 'range') {
      return !event || isActivationKey(event) || isArrowNavigationKey(event);
    }
    if (inputType === 'radio') {
      return !event || isActivationKey(event) || isArrowNavigationKey(event);
    }
    if (
      inputType === 'button' ||
      inputType === 'submit' ||
      inputType === 'reset' ||
      inputType === 'checkbox'
    ) {
      return !event || isActivationKey(event);
    }
    return true;
  }

  if (target.closest(ARROW_AND_ACTIVATION_SELECTOR) !== null) {
    return !event || isActivationKey(event) || isArrowNavigationKey(event);
  }

  if (target.closest(ACTIVATION_ONLY_SELECTOR) !== null) {
    return !event || isActivationKey(event);
  }

  return false;
}
