import toast, { type ToastOptions } from 'react-hot-toast';
import { getToastErrorMessage } from './toastError';

/** Apply the product toast policy once at the application boundary. */
export function installToastPolicy() {
  const originalError = toast.error.bind(toast);
  const originalSuccess = toast.success.bind(toast);

  // Sanitize every error toast so cashiers never see raw HTTP / stack text.
  toast.error = ((message: unknown, options?: ToastOptions) =>
    originalError(
      getToastErrorMessage(message, 'Something went wrong. Please try again.'),
      options,
    )) as typeof toast.error;

  // Keep success messages, but drop empty / technical noise.
  toast.success = ((message: unknown, options?: ToastOptions) => {
    const text =
      typeof message === 'string'
        ? message.trim()
        : message instanceof Error
          ? message.message.trim()
          : '';
    if (!text) return '';
    // Never surface raw status-code style text as a "success".
    if (/request failed with status code|^\d{3}\b|network error/i.test(text)) {
      return '';
    }
    return originalSuccess(text, options);
  }) as typeof toast.success;
}
