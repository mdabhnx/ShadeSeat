import { el, initTripControls } from './trip-controls.js';
import { buildTripUrl, resolveInitialTripParams } from './trip-params.js';

export function initLanding(
  navigate: (url: string) => void = (url) => window.location.assign(url),
): void {
  const form = el<HTMLFormElement>('trip-form');
  const errorBox = el<HTMLDivElement>('error');
  const submitBtn = el<HTMLButtonElement>('submit-trip');

  const showError = (message: string): void => {
    errorBox.textContent = message;
    errorBox.classList.remove('hidden');
  };

  const clearError = (): void => {
    errorBox.textContent = '';
    errorBox.classList.add('hidden');
  };

  const initial = resolveInitialTripParams(window.location.search);
  const controls = initTripControls(initial, () => {
    clearError();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearError();
    submitBtn.disabled = true;

    try {
      const result = await controls.validate();
      if (!result.ok) {
        showError(result.error);
        submitBtn.disabled = false;
        return;
      }
      navigate(buildTripUrl(controls.getParams()));
    } catch (err) {
      showError((err as Error).message);
      submitBtn.disabled = false;
    }
  });
}

if (typeof document !== 'undefined' && document.getElementById('trip-form')) {
  initLanding();
}
