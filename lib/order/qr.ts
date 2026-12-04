import "server-only";

import QRCode from "qrcode";

/**
 * QR code de virement (EPC069-12) : niveau de correction M, imposé par la norme.
 * SVG pour la page, PNG pour l'e-mail (image intégrée) et le PDF.
 */
const options = { errorCorrectionLevel: "M" as const, margin: 2 };

export async function qrSvg(payload: string): Promise<string> {
  return QRCode.toString(payload, {
    ...options,
    type: "svg",
    color: { dark: "#1c1c1c", light: "#ffffff" },
  });
}

export async function qrPng(payload: string, width = 360): Promise<Buffer> {
  return QRCode.toBuffer(payload, { ...options, type: "png", width });
}
