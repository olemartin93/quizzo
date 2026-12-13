import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** QR code that opens the join page with the PIN filled in. */
export function JoinQr({ url, className }: { url: string; className?: string }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(url, { margin: 1, width: 320, color: { dark: '#0b1026', light: '#ffffff' } })
      .then((data) => !cancelled && setDataUrl(data))
      .catch(() => !cancelled && setDataUrl(null));
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (!dataUrl) return <div className={className} />;
  return <img src={dataUrl} alt="Scan to join the game" className={className} />;
}
