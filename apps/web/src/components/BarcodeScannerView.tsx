import {
  Camera,
  CameraOff,
  FileText,
  Flashlight,
  FlashlightOff,
  ImageUp,
  RefreshCw,
  SwitchCamera,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  decodeBarcodeFromFile,
  startCameraScan,
  type CameraDeviceOption,
  type CameraScanController,
  type DetectedBarcode,
  type ScannerEngine,
} from '../lib/barcode-scanner.js';
import type { CameraErrorCode } from '../lib/barcode-utils.js';

interface BarcodeScannerViewProps {
  onBarcodeDetected: (barcode: string, meta: { engine: ScannerEngine; source: string }) => void;
}

const CAN_RETRY_ERRORS = new Set<CameraErrorCode>([
  'permission_denied',
  'not_found',
  'not_readable',
  'unknown',
]);

export function BarcodeScannerView({ onBarcodeDetected }: BarcodeScannerViewProps) {
  const { t } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controllerRef = useRef<CameraScanController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const detectedLockRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(true);
  const [status, setStatus] = useState<'starting' | 'scanning' | 'paused' | 'error'>('starting');
  const [errorCode, setErrorCode] = useState<CameraErrorCode | null>(null);
  const [engine, setEngine] = useState<ScannerEngine | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [devices, setDevices] = useState<CameraDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(undefined);
  const [announcement, setAnnouncement] = useState('');
  const [retryToken, setRetryToken] = useState(0);

  const stopController = useCallback(() => {
    controllerRef.current?.stop();
    controllerRef.current = null;
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  useEffect(() => {
    if (!cameraActive || !videoRef.current) {
      stopController();
      setStatus('paused');
      return;
    }

    let cancelled = false;
    detectedLockRef.current = false;
    setStatus('starting');
    setErrorCode(null);

    void startCameraScan({
      video: videoRef.current,
      deviceId: selectedDeviceId,
      onDetected: (detection: DetectedBarcode) => {
        if (cancelled || detectedLockRef.current) return;
        detectedLockRef.current = true;
        if (typeof navigator.vibrate === 'function') {
          navigator.vibrate(50);
        }
        setAnnouncement(`Detected barcode ${detection.barcode}`);
        stopController();
        onBarcodeDetected(detection.barcode, {
          engine: detection.engine,
          source: 'camera',
        });
      },
      onError: (code) => {
        if (cancelled) return;
        setErrorCode(code);
        setStatus('error');
        setAnnouncement(tRef.current(`scanner.errors.${code}.title`));
      },
    }).then((controller) => {
      if (!controller) return;
      if (cancelled) {
        controller.stop();
        return;
      }
      controllerRef.current = controller;
      setEngine(controller.engine);
      setTorchSupported(controller.torchSupported);
      setDevices(controller.devices);
      setStatus('scanning');
      setAnnouncement('Camera ready. Point at a food package barcode.');
    });

    return () => {
      cancelled = true;
      stopController();
    };
  }, [cameraActive, onBarcodeDetected, retryToken, selectedDeviceId, stopController]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        stopController();
        setCameraActive(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [stopController]);

  const handleToggleTorch = async () => {
    if (!controllerRef.current) return;
    const next = !torchOn;
    const ok = await controllerRef.current.setTorch(next);
    if (ok) {
      setTorchOn(next);
      setAnnouncement(next ? 'Flashlight turned on' : 'Flashlight turned off');
    }
  };

  const handleSwitchCamera = () => {
    if (devices.length < 2) return;
    const currentIdx = devices.findIndex((d) => d.deviceId === selectedDeviceId);
    const nextDevice = devices[(currentIdx + 1) % devices.length];
    if (nextDevice) {
      setSelectedDeviceId(nextDevice.deviceId);
      setAnnouncement(`Switched camera to ${nextDevice.label}`);
    }
  };

  const handleImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setAnnouncement('Scanning uploaded image for barcode...');
    try {
      const hit = await decodeBarcodeFromFile(file);
      if (hit) {
        setAnnouncement(`Detected barcode ${hit.barcode}`);
        stopController();
        onBarcodeDetected(hit.barcode, { engine: hit.engine, source: 'image' });
      } else {
        setAnnouncement(t('scanner.imageNotFound'));
      }
    } catch {
      setAnnouncement(t('scanner.imageNotFound'));
    }
  };

  const canRetryError = errorCode ? CAN_RETRY_ERRORS.has(errorCode) : false;

  return (
    <section aria-label="Barcode camera scanner" className="space-y-2.5">
      <div
        className="overflow-hidden rounded-[1.75rem] border border-line bg-[#0B100E]"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden sm:aspect-[16/10]">
          <video
            ref={videoRef}
            playsInline
            muted
            aria-label="Live camera viewfinder for scanning food barcodes"
            className={`absolute inset-0 h-full w-full object-cover ${status === 'error' || !cameraActive ? 'invisible' : 'visible'}`}
          />

          {status === 'scanning' && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center p-6"
            >
              <div className="relative h-44 w-full max-w-xs rounded-2xl border border-white/25 bg-black/10">
                {/* Precision corner reticles */}
                <span className="absolute -top-0.5 -left-0.5 h-6 w-6 rounded-tl-2xl border-t-2 border-l-2 border-[#4CE0AA]" />
                <span className="absolute -top-0.5 -right-0.5 h-6 w-6 rounded-tr-2xl border-t-2 border-r-2 border-[#4CE0AA]" />
                <span className="absolute -bottom-0.5 -left-0.5 h-6 w-6 rounded-bl-2xl border-b-2 border-l-2 border-[#4CE0AA]" />
                <span className="absolute -right-0.5 -bottom-0.5 h-6 w-6 rounded-br-2xl border-r-2 border-b-2 border-[#4CE0AA]" />
                <div className="scanline-animate h-0.5 w-full rounded-full bg-[#4CE0AA] shadow-[0_0_12px_rgba(76,224,170,0.85)]" />
                <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/15 bg-[#0B100E]/85 px-3 py-1 text-[11px] font-medium text-[#E5F7F0]">
                  {t('scanner.pointHint')}
                </span>
              </div>
            </div>
          )}

          {status === 'starting' && cameraActive && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#0D1311] p-6 text-center text-[#D8E2DD]">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-[#4CE0AA]">
                <Camera className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium">{t('scanner.starting')}</p>
            </div>
          )}

          {!cameraActive && status !== 'error' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0D1311] p-6 text-center text-[#E5ECE9]">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-[#9AA8A1]">
                <CameraOff className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="text-sm text-[#B8C4BE]">Camera paused to save battery.</p>
              <button
                type="button"
                onClick={() => setCameraActive(true)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#38C793] px-5 text-sm font-semibold text-[#041B12] transition hover:bg-[#53D4A5] active:scale-[0.98]"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                Resume Camera
              </button>
            </div>
          )}

          {status === 'error' && errorCode && (
            <div
              role="alert"
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#101614] p-6 text-center text-[#F2F4F3]"
            >
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E2B144]/30 bg-[#E2B144]/12 text-[#F4D284]">
                <CameraOff className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="max-w-sm space-y-1">
                <p className="text-[15px] font-semibold">
                  {t(`scanner.errors.${errorCode}.title`)}
                </p>
                <p className="text-xs leading-relaxed text-[#A7B5AE]">
                  {t(`scanner.errors.${errorCode}.detail`)}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {canRetryError && (
                  <button
                    type="button"
                    onClick={() => {
                      setCameraActive(true);
                      setRetryToken((n) => n + 1);
                    }}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#38C793] px-4 text-xs font-semibold text-[#041B12] transition hover:bg-[#53D4A5] active:scale-[0.98]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('common.retry')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 text-xs font-semibold text-[#F2F4F3] transition hover:bg-white/16 active:scale-[0.98]"
                >
                  <ImageUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('scanner.uploadBarcode')}</span>
                </button>
                <Link
                  to="/scan-label"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 text-xs font-semibold text-[#F2F4F3] transition hover:bg-white/16 active:scale-[0.98]"
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('scanner.labelPhotoCta')}</span>
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Integrated quick-action dock (fixed h-14 keeps CLS = 0 across camera states) */}
        <div className="flex h-14 items-center justify-between gap-2 border-t border-white/10 bg-[#0E1412] px-3 text-xs text-[#E4ECE8]">
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
              status === 'scanning'
                ? 'border-[#38C793]/35 bg-[#38C793]/14 text-[#89E8C3]'
                : 'border-white/10 bg-white/6 text-[#BAC6C0]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                status === 'scanning' ? 'bg-[#4CE0AA]' : 'bg-[#7A8881]'
              }`}
              aria-hidden="true"
            />
            {status === 'scanning'
              ? engine === 'native'
                ? 'Native'
                : 'ZXing'
              : status === 'error'
                ? 'Camera Off'
                : status === 'starting'
                  ? 'Initializing'
                  : 'Paused'}
          </span>

          <div className="flex shrink-0 items-center gap-1.5">
            {torchSupported && status === 'scanning' && (
              <button
                type="button"
                onClick={() => void handleToggleTorch()}
                aria-pressed={torchOn}
                aria-label={torchOn ? 'Torch Off' : 'Torch'}
                className="inline-flex h-9 items-center gap-1 rounded-full border border-white/10 bg-white/8 px-2.5 font-medium whitespace-nowrap text-[#F2F4F3] transition hover:bg-white/14 active:scale-[0.97]"
              >
                {torchOn ? (
                  <FlashlightOff className="h-3.5 w-3.5 text-[#F4D284]" aria-hidden="true" />
                ) : (
                  <Flashlight className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            )}

            {devices.length > 1 && status === 'scanning' && (
              <button
                type="button"
                onClick={handleSwitchCamera}
                aria-label="Switch camera"
                className="inline-flex h-9 items-center gap-1 rounded-full border border-white/10 bg-white/8 px-2.5 font-medium whitespace-nowrap text-[#F2F4F3] transition hover:bg-white/14 active:scale-[0.97]"
              >
                <SwitchCamera className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {cameraActive && status !== 'error' && (
              <button
                type="button"
                onClick={() => setCameraActive(false)}
                aria-label="Pause camera"
                className="inline-flex h-9 items-center gap-1 rounded-full border border-white/10 bg-white/8 px-2.5 font-medium whitespace-nowrap text-[#F2F4F3] transition hover:bg-white/14 active:scale-[0.97]"
              >
                <CameraOff className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {status !== 'error' && (
              <>
                <Link
                  to="/scan-label"
                  className="inline-flex h-9 items-center gap-1 rounded-full border border-white/15 bg-white/8 px-2.5 text-[11px] font-medium whitespace-nowrap text-[#F2F4F3] transition hover:bg-white/14 active:scale-[0.97]"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('scanner.labelPhotoCta')}</span>
                </Link>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label={t('scanner.uploadBarcode')}
                  className="inline-flex h-9 items-center gap-1 rounded-full border border-[#38C793]/30 bg-[#38C793]/16 px-2.5 text-[11px] font-medium whitespace-nowrap text-[#A9F0D4] transition hover:bg-[#38C793]/24 active:scale-[0.97]"
                >
                  <ImageUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{t('scanner.uploadBarcode')}</span>
                </button>
              </>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              aria-label={t('scanner.uploadImageAria')}
              onChange={(e) => void handleImageUpload(e)}
              className="hidden"
            />
          </div>
        </div>
      </div>

      <p
        role="status"
        aria-live="polite"
        className="h-5 truncate px-1 text-xs font-medium text-ink-muted"
      >
        {announcement}
      </p>
    </section>
  );
}
