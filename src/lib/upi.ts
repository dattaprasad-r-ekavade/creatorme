import QRCode from 'qrcode';

export function buildUpiPayUrl(opts: {
  upiId: string;
  payeeName: string;
  amountInr: number;
  note?: string;
}) {
  const params = new URLSearchParams({
    pa: opts.upiId,
    pn: opts.payeeName,
    am: opts.amountInr.toFixed(2),
    cu: 'INR',
  });
  if (opts.note) params.set('tn', opts.note);
  return `upi://pay?${params.toString()}`;
}

export async function generateUpiQrDataUrl(upiUrl: string) {
  return QRCode.toDataURL(upiUrl, {
    margin: 2,
    width: 280,
    color: { dark: '#0B3D2E', light: '#FFFFFF' },
  });
}
