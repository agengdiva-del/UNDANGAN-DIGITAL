import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode } from 'lucide-react';

interface QrCodeDisplayProps {
  value: string;
  size?: number;
  label: string;
  dimmed?: boolean;
}

export function QrCodeDisplay({ value, size = 216, label, dimmed = false }: QrCodeDisplayProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#141413',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (failed) {
    return (
      <div
        className="flex flex-col items-center justify-center rounded-xl border border-line bg-canvas text-ink-muted"
        style={{ width: size, height: size }}
      >
        <QrCode className="w-8 h-8 mb-2 opacity-60" />
        <span className="text-xs text-center px-3">Gagal memuat kode QR</span>
      </div>
    );
  }

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-xl bg-white p-2 border border-line transition-opacity ${
        dimmed ? 'opacity-45 grayscale' : ''
      }`}
      style={{ width: size + 16, height: size + 16 }}
    >
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={label}
          width={size}
          height={size}
          className="block rounded-md"
          style={{ width: size, height: size }}
        />
      ) : (
        <div
          className="rounded-md bg-canvas animate-pulse"
          style={{ width: size, height: size }}
          aria-label="Memuat QR Code"
        />
      )}
    </div>
  );
}
