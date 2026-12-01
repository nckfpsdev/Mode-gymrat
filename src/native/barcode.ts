import { isNative } from './platform';

/**
 * Barcode scanning (Android) via ML Kit (Google code scanner module).
 * Returns null if unsupported, cancelled or permission denied.
 */
export async function scanBarcode(): Promise<string | null> {
  if (!isNative) return null;
  const { BarcodeScanner, BarcodeFormat } = await import('@capacitor-mlkit/barcode-scanning');
  const { supported } = await BarcodeScanner.isSupported();
  if (!supported) return null;
  try {
    const avail = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
    if (!avail.available) await BarcodeScanner.installGoogleBarcodeScannerModule();
  } catch {
    /* continue: scan() will report */
  }
  try {
    const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.Ean13, BarcodeFormat.Ean8, BarcodeFormat.UpcA, BarcodeFormat.UpcE] });
    return barcodes[0]?.rawValue ?? null;
  } catch {
    return null;
  }
}

export const barcodeSupported = isNative;
