import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Keyboard } from 'lucide-react';
import { InlineAlert } from '../../components/feedback/Feedback.jsx';
import { FormField } from '../../components/forms/FormField.jsx';
import { Button, Card, Input, Select } from '../../components/ui/Primitives.jsx';

export default function QrScannerPanel({
  sessions = [],
  selectedSessionId,
  onSelectSession,
  mode = 'check-in',
  onModeChange,
  isBusy = false,
  lastResult = null,
  onScanToken,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const busyRef = useRef(false);
  const lastScannedRef = useRef({ token: '', at: 0 });

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [manualToken, setManualToken] = useState('');

  busyRef.current = isBusy;

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
  };

  useEffect(() => () => stopCamera(), []);

  useEffect(() => {
    if (!cameraActive || !selectedSessionId) return undefined;
    const supported = typeof window !== 'undefined' && 'BarcodeDetector' in window;
    if (!supported) {
      setCameraError('Browser BarcodeDetector API is unavailable here. Use the manual credential entry below.');
      stopCamera();
      return undefined;
    }

    let cancelled = false;
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] });

    const tick = async () => {
      if (cancelled) return;
      const video = videoRef.current;
      if (video && video.readyState >= 2 && !busyRef.current) {
        try {
          const codes = await detector.detect(video);
          const raw = codes?.[0]?.rawValue?.trim();
          const now = Date.now();
          if (raw && (raw !== lastScannedRef.current.token || now - lastScannedRef.current.at > 3000)) {
            lastScannedRef.current = { token: raw, at: now };
            onScanToken(raw);
          }
        } catch {
          // ignore transient frame decode errors
        }
      }
      if (!cancelled) requestAnimationFrame(tick);
    };

    const rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [cameraActive, selectedSessionId, onScanToken]);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access requires HTTPS or localhost in a supported browser. Use manual entry below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      setCameraError(err?.message || 'Camera permission denied or unavailable. Use manual credential entry.');
      stopCamera();
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const trimmed = manualToken.trim();
    if (!trimmed || !selectedSessionId || isBusy) return;
    onScanToken(trimmed);
    setManualToken('');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id="scan-session" label="Attendance Session" required>
            <Select id="scan-session" value={selectedSessionId} onChange={e => onSelectSession(e.target.value)}>
              <option value="">Select session…</option>
              {sessions.map(s => (
                <option key={s._id} value={s._id}>{s.title} ({s.status})</option>
              ))}
            </Select>
          </FormField>
          <FormField id="scan-mode" label="Scanner Mode">
            <Select id="scan-mode" value={mode} onChange={e => onModeChange(e.target.value)}>
              <option value="check-in">Check-in</option>
              <option value="check-out">Check-out</option>
            </Select>
          </FormField>
        </div>

        <div className="overflow-hidden rounded-lg border border-border bg-black/90">
          <video ref={videoRef} playsInline muted className="aspect-video w-full object-cover" />
        </div>

        <div className="flex flex-wrap gap-2">
          {!cameraActive ? (
            <Button type="button" onClick={startCamera} disabled={!selectedSessionId}>
              <Camera size={16} /> Start Rear Camera
            </Button>
          ) : (
            <Button type="button" variant="secondary" onClick={stopCamera}>
              <CameraOff size={16} /> Stop Camera
            </Button>
          )}
        </div>

        {cameraError && (
          <InlineAlert tone="warning" title="Camera fallback active">
            {cameraError}
          </InlineAlert>
        )}
      </Card>

      <div className="space-y-4">
        <Card className="space-y-3">
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
            <Keyboard size={18} /> Manual Credential Entry
          </h3>
          <p className="text-xs text-muted">
            Local QR decoding never transmits camera frames to the server. Paste or enter a credential token if the camera is unavailable.
          </p>
          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <Input
              aria-label="QR credential token"
              placeholder="bbs_chk_..."
              value={manualToken}
              onChange={e => setManualToken(e.target.value)}
              disabled={!selectedSessionId || isBusy}
            />
            <Button type="submit" disabled={!selectedSessionId || !manualToken.trim() || isBusy}>
              {isBusy ? 'Processing…' : mode === 'check-out' ? 'Check out' : 'Check in'}
            </Button>
          </form>
        </Card>

        {lastResult && (
          <InlineAlert
            tone={lastResult.tone || (lastResult.ok ? 'success' : 'error')}
            title={lastResult.title}
          >
            {lastResult.message}
          </InlineAlert>
        )}
      </div>
    </div>
  );
}
