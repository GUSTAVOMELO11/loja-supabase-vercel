let modulePromise: Promise<typeof import('qrcode')> | undefined;

/** Cache only the library download, never a buyer's code or generated QR image. */
export function preloadPixQr(): Promise<typeof import('qrcode')> {
  return modulePromise ??= import('qrcode').catch(error => {
    modulePromise = undefined;
    throw error;
  });
}
