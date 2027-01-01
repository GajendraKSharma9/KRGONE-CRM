import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  Upload,
  X,
  Sparkles,
  FileText,
  RefreshCw,
  CheckCircle,
  Trash2,
  Plus,
  AlertCircle,
  FlipHorizontal,
  FileCheck,
  Zap,
  ZapOff,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Maximize2,
  Crop,
  SlidersHorizontal,
  Smartphone,
  Focus,
  Check
} from 'lucide-react';
import { aiExtractService, ExtractedLeadRecord, ExtractProgress } from '../services/aiExtractService';
import {
  ScanFilterMode,
  NormalizedCropRect,
  processDocumentImage,
  computeGuideCropForVideo
} from '../services/documentScanProcessor';

interface SmartCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExtracted: (records: ExtractedLeadRecord[]) => void;
}

type FramePreset = 'a4-portrait' | 'a4-landscape' | 'card' | 'free';

interface CapturedScanItem {
  id: string;
  name: string;
  rawData: string;
  data: string;
  mimeType: string;
  preview: string;
  filterMode: ScanFilterMode;
  rotation: 0 | 90 | 180 | 270;
  cropRect: NormalizedCropRect | null;
  useCrop: boolean;
  width?: number;
  height?: number;
  sharpnessScore?: number;
  sharpnessLabel?: 'Sharp Focus' | 'Good Clarity' | 'Slight Softness';
  isProcessing?: boolean;
}

export const SmartCaptureModal: React.FC<SmartCaptureModalProps> = ({
  isOpen,
  onClose,
  onExtracted
}) => {
  const [activeTab, setActiveTab] = useState<'camera' | 'upload'>('upload');

  // Camera hardware & stream refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const guideBoxRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [streamInfo, setStreamInfo] = useState<string>('Initializing...');
  const [hasTorch, setHasTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [hardwareZoomRange, setHardwareZoomRange] = useState<{ min: number; max: number; step: number } | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [focusReticle, setFocusReticle] = useState<{ x: number; y: number } | null>(null);

  // Scanner framing & processing defaults
  const [frameMode, setFrameMode] = useState<FramePreset>('a4-portrait');
  const [defaultFilter, setDefaultFilter] = useState<ScanFilterMode>('crisp');
  const [autoCropToGuide, setAutoCropToGuide] = useState<boolean>(true);
  const [isFlashing, setIsFlashing] = useState(false);
  const [isSnapping, setIsSnapping] = useState(false);

  // Captured/uploaded queue
  const [capturedFiles, setCapturedFiles] = useState<CapturedScanItem[]>([]);
  const [inspectingId, setInspectingId] = useState<string | null>(null);
  const [inspectZoom, setInspectZoom] = useState<1 | 2 | 3>(1);

  // Extraction state
  const [customPrompt, setCustomPrompt] = useState('');
  const [deepScan, setDeepScan] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractElapsedSec, setExtractElapsedSec] = useState(0);
  const [extractProgress, setExtractProgress] = useState<ExtractProgress | null>(null);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractedRecords, setExtractedRecords] = useState<ExtractedLeadRecord[]>([]);
  const [step, setStep] = useState<'capture' | 'review'>('capture');

  // Start Camera Stream with max resolution + continuous autofocus
  const startCamera = async () => {
    setCameraError(null);
    setTorchOn(false);
    setZoomLevel(1);
    setStreamInfo('Requesting UHD Sensor...');

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 3840, min: 1280 },
          height: { ideal: 2160, min: 720 }
        },
        audio: false
      });

      streamRef.current = stream;

      const track = stream.getVideoTracks()[0];
      if (track) {
        const capabilities = (track.getCapabilities ? track.getCapabilities() : {}) as any;

        // Enable continuous autofocus if browser/hardware exposes it
        if (Array.isArray(capabilities.focusMode) && capabilities.focusMode.includes('continuous')) {
          try {
            await track.applyConstraints({
              advanced: [{ focusMode: 'continuous' } as any]
            });
          } catch {
            // Ignore unsupported advanced constraint
          }
        }

        setHasTorch(Boolean(capabilities.torch));

        if (capabilities.zoom && typeof capabilities.zoom.max === 'number' && capabilities.zoom.max > 1) {
          setHardwareZoomRange({
            min: capabilities.zoom.min || 1,
            max: Math.min(capabilities.zoom.max, 4),
            step: capabilities.zoom.step || 0.1
          });
        } else {
          setHardwareZoomRange(null);
        }

        const settings = track.getSettings ? track.getSettings() : {};
        if (settings.width && settings.height) {
          const tier = settings.width >= 3000 ? '4K UHD' : settings.width >= 1900 ? '1080p HD' : 'HD';
          setStreamInfo(`${settings.width}×${settings.height} ${tier}`);
        } else {
          setStreamInfo('HD Sensor Ready');
        }
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
        setIsCameraActive(true);
      }
    } catch (err: any) {
      console.error('Camera access error:', err);
      setCameraError(
        'Unable to open browser camera. You can grant camera access, tap "Phone Native Camera" below for crisp 12MP+ scans, or use Upload Image/PDF.'
      );
      setIsCameraActive(false);
    }
  };

  // Stop Camera Stream cleanly
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.stop();
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    setTorchOn(false);
    setHasTorch(false);
  };

  useEffect(() => {
    if (isOpen && activeTab === 'camera' && step === 'capture') {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [isOpen, activeTab, facingMode, step]);

  useEffect(() => {
    if (!isExtracting) {
      setExtractElapsedSec(0);
      return;
    }
    const startedAt = Date.now();
    const timer = setInterval(() => {
      setExtractElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);
    return () => clearInterval(timer);
  }, [isExtracting]);

  if (!isOpen) return null;

  // Toggle Camera Flashlight / Torch
  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const nextTorch = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: nextTorch } as any]
      });
      setTorchOn(nextTorch);
    } catch (err) {
      console.warn('Torch toggle failed:', err);
    }
  };

  // Handle Zoom Slider (Hardware zoom when available, else digital crop zoom)
  const handleZoomChange = async (nextZoom: number) => {
    setZoomLevel(nextZoom);
    const track = streamRef.current?.getVideoTracks()[0];
    if (track && hardwareZoomRange) {
      try {
        await track.applyConstraints({
          advanced: [{ zoom: nextZoom } as any]
        });
      } catch {
        // Fallback to digital center crop
      }
    }
  };

  // Tap-to-Focus reticle & single-shot AF trigger
  const handleTapToFocus = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (!videoRef.current || !isCameraActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const normX = Math.max(0.05, Math.min(0.95, px / rect.width));
    const normY = Math.max(0.05, Math.min(0.95, py / rect.height));

    setFocusReticle({ x: px, y: py });
    setTimeout(() => setFocusReticle(null), 1100);

    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const capabilities = (track.getCapabilities ? track.getCapabilities() : {}) as any;

    try {
      const adv: any = {};
      if (capabilities.focusMode?.includes('single-shot')) {
        adv.focusMode = 'single-shot';
      }
      if (capabilities.pointsOfInterest) {
        adv.pointsOfInterest = [{ x: normX, y: normY }];
      }
      if (Object.keys(adv).length > 0) {
        await track.applyConstraints({ advanced: [adv] });
        if (capabilities.focusMode?.includes('continuous')) {
          setTimeout(() => {
            track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as any] }).catch(() => {});
          }, 1500);
        }
      }
    } catch {
      // Ignore if camera driver ignores manual AF point
    }
  };

  // Helper to apply filter/crop/rotation to a CapturedScanItem asynchronously
  const reprocessCapturedItem = async (
    id: string,
    rawData: string,
    options: {
      filterMode: ScanFilterMode;
      rotation: 0 | 90 | 180 | 270;
      cropRect: NormalizedCropRect | null;
      useCrop: boolean;
    }
  ) => {
    setCapturedFiles((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isProcessing: true } : item))
    );

    try {
      const processed = await processDocumentImage(rawData, {
        filter: options.filterMode,
        rotation: options.rotation,
        cropRect: options.useCrop ? options.cropRect : null,
        maxDimension: 2048
      });

      setCapturedFiles((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                data: processed.dataUrl,
                preview: processed.dataUrl,
                filterMode: options.filterMode,
                rotation: options.rotation,
                cropRect: options.cropRect,
                useCrop: options.useCrop,
                width: processed.width,
                height: processed.height,
                sharpnessScore: processed.sharpnessScore,
                sharpnessLabel: processed.sharpnessLabel,
                isProcessing: false
              }
            : item
        )
      );
    } catch (err) {
      console.error('Document scan processing failed:', err);
      setCapturedFiles((prev) =>
        prev.map((item) => (item.id === id ? { ...item, isProcessing: false } : item))
      );
    }
  };

  // Helper: read Blob as Data URL
  const blobToDataUrl = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(blob);
    });

  // High-Res Photo Snap (Native ImageCapture still frame first, video canvas fallback)
  const handleSnapPhoto = async () => {
    if (!videoRef.current || !canvasRef.current || isSnapping) return;
    setIsSnapping(true);

    const video = videoRef.current;
    const canvas = canvasRef.current;

    // Trigger immediate shutter flash feedback
    setIsFlashing(true);
    setTimeout(() => setIsFlashing(false), 180);

    try {
      let rawDataUrl = '';
      let usedStillPhoto = false;
      const track = streamRef.current?.getVideoTracks()[0];

      // Attempt native full-sensor still photograph via ImageCapture (12MP+ sharpness on supported devices)
      if (track && typeof (window as any).ImageCapture === 'function') {
        try {
          const imageCapture = new (window as any).ImageCapture(track);
          const photoBlob: Blob = await imageCapture.takePhoto();
          rawDataUrl = await blobToDataUrl(photoBlob);
          usedStillPhoto = true;
        } catch {
          usedStillPhoto = false;
        }
      }

      // Fallback: grab full-resolution video frame
      if (!rawDataUrl) {
        canvas.width = video.videoWidth || 1920;
        canvas.height = video.videoHeight || 1080;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        rawDataUrl = canvas.toDataURL('image/jpeg', 0.96);
      }

      // Compute normalized guide crop (or digital zoom center crop)
      let cropRect: NormalizedCropRect | null = null;
      const vw = video.videoWidth || 1920;
      const vh = video.videoHeight || 1080;

      if (autoCropToGuide && frameMode !== 'free' && guideBoxRef.current) {
        const videoCrop = computeGuideCropForVideo(video, guideBoxRef.current, 0.03);
        if (videoCrop) {
          // Verify aspect ratio safety if ImageCapture still sensor differs from preview stream
          if (usedStillPhoto) {
            const img = await new Promise<HTMLImageElement>((res, rej) => {
              const el = new Image();
              el.onload = () => res(el);
              el.onerror = rej;
              el.src = rawDataUrl;
            });
            const stillRatio = img.naturalWidth / img.naturalHeight;
            const streamRatio = vw / vh;
            if (Math.abs(stillRatio - streamRatio) < 0.12) {
              cropRect = videoCrop;
            }
          } else {
            cropRect = videoCrop;
          }
        }
      }

      // Apply software zoom center crop if no hardware zoom and zoom > 1.05
      if (!hardwareZoomRange && zoomLevel > 1.05) {
        const factor = 1 / zoomLevel;
        if (cropRect) {
          const nw = cropRect.width * factor;
          const nh = cropRect.height * factor;
          cropRect = {
            x: cropRect.x + (cropRect.width - nw) / 2,
            y: cropRect.y + (cropRect.height - nh) / 2,
            width: nw,
            height: nh
          };
        } else {
          cropRect = {
            x: (1 - factor) / 2,
            y: (1 - factor) / 2,
            width: factor,
            height: factor
          };
        }
      }

      const id = `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const useCrop = Boolean(cropRect);

      const processed = await processDocumentImage(rawDataUrl, {
        filter: defaultFilter,
        rotation: 0,
        cropRect: useCrop ? cropRect : null,
        maxDimension: 2048
      });

      const labelTag =
        frameMode === 'a4-portrait'
          ? 'A4 Scan'
          : frameMode === 'a4-landscape'
          ? 'A4 Wide'
          : frameMode === 'card'
          ? 'Card'
          : 'Scan';

      const newSnap: CapturedScanItem = {
        id,
        name: `${labelTag} #${capturedFiles.length + 1}.jpg`,
        rawData: rawDataUrl,
        data: processed.dataUrl,
        mimeType: 'image/jpeg',
        preview: processed.dataUrl,
        filterMode: defaultFilter,
        rotation: 0,
        cropRect,
        useCrop,
        width: processed.width,
        height: processed.height,
        sharpnessScore: processed.sharpnessScore,
        sharpnessLabel: processed.sharpnessLabel,
        isProcessing: false
      };

      setCapturedFiles((prev) => [...prev, newSnap]);
    } catch (err) {
      console.error('Snap photo failed:', err);
      setExtractError('Could not capture frame cleanly. Try tapping the page to focus or use Phone Native Camera.');
    } finally {
      setIsSnapping(false);
    }
  };

  // Shared handler for Upload tab files AND Mobile Native Camera capture input
  const processIncomingFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const newItems: CapturedScanItem[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      try {
        const base64Obj = await aiExtractService.fileToBase64(file);
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        const id = `file_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`;

        if (isPdf) {
          newItems.push({
            id,
            name: file.name,
            rawData: base64Obj.data,
            data: base64Obj.data,
            mimeType: 'application/pdf',
            preview: 'pdf_placeholder',
            filterMode: 'original',
            rotation: 0,
            cropRect: null,
            useCrop: false
          });
        } else {
          // Optimize resolution (up to 2048px) & enhance text legibility immediately
          const processed = await processDocumentImage(base64Obj.data, {
            filter: defaultFilter,
            rotation: 0,
            cropRect: null,
            maxDimension: 2048
          });

          newItems.push({
            id,
            name: file.name || `Scan #${capturedFiles.length + i + 1}.jpg`,
            rawData: base64Obj.data,
            data: processed.dataUrl,
            mimeType: 'image/jpeg',
            preview: processed.dataUrl,
            filterMode: defaultFilter,
            rotation: 0,
            cropRect: null,
            useCrop: false,
            width: processed.width,
            height: processed.height,
            sharpnessScore: processed.sharpnessScore,
            sharpnessLabel: processed.sharpnessLabel
          });
        }
      } catch (err) {
        console.error('Error processing incoming file:', err);
      }
    }

    setCapturedFiles((prev) => [...prev, ...newItems]);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    await processIncomingFiles(e.target.files);
    e.target.value = '';
  };

  const handleNativeCameraCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    await processIncomingFiles(e.target.files);
    e.target.value = '';
  };

  const removeFile = (id: string) => {
    if (inspectingId === id) setInspectingId(null);
    setCapturedFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleChangeItemFilter = async (item: CapturedScanItem, filter: ScanFilterMode) => {
    if (item.mimeType === 'application/pdf') return;
    await reprocessCapturedItem(item.id, item.rawData, {
      filterMode: filter,
      rotation: item.rotation,
      cropRect: item.cropRect,
      useCrop: item.useCrop
    });
  };

  const handleRotateItem = async (item: CapturedScanItem) => {
    if (item.mimeType === 'application/pdf') return;
    const nextRot = ((item.rotation + 90) % 360) as 0 | 90 | 180 | 270;
    await reprocessCapturedItem(item.id, item.rawData, {
      filterMode: item.filterMode,
      rotation: nextRot,
      cropRect: item.cropRect,
      useCrop: item.useCrop
    });
  };

  const handleToggleItemCrop = async (item: CapturedScanItem) => {
    if (item.mimeType === 'application/pdf' || !item.cropRect) return;
    await reprocessCapturedItem(item.id, item.rawData, {
      filterMode: item.filterMode,
      rotation: item.rotation,
      cropRect: item.cropRect,
      useCrop: !item.useCrop
    });
  };

  // Run AI Extraction via server-side Gemini endpoint
  const handleRunAiExtraction = async () => {
    if (capturedFiles.length === 0) {
      setExtractError('Please snap an A4 document / card or upload an image/PDF first.');
      return;
    }

    setIsExtracting(true);
    setExtractError(null);
    setExtractProgress({ current: 0, total: capturedFiles.length, message: 'Preparing enhanced pages for OCR...' });
    stopCamera();

    try {
      const payloadFiles = capturedFiles.map((f) => ({
        data: f.data,
        mimeType: f.mimeType,
        name: f.name
      }));

      const results = await aiExtractService.extractFromFiles(
        payloadFiles,
        customPrompt,
        (prog) => setExtractProgress(prog),
        { deepScan }
      );

      if (!results || results.length === 0) {
        setExtractError(
          'No business details detected. Try switching the scan filter to "B&W Scan" or tapping to zoom and confirm micro-text clarity.'
        );
      } else {
        setExtractedRecords(results);
        setStep('review');
      }
    } catch (err: any) {
      console.error('Extraction error:', err);
      setExtractError(err.message || 'AI Extraction failed. Please try again.');
    } finally {
      setIsExtracting(false);
      setExtractProgress(null);
    }
  };

  // Record modification helpers
  const handleUpdateRecord = (index: number, field: keyof ExtractedLeadRecord, value: string) => {
    setExtractedRecords((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleAddBlankRow = () => {
    setExtractedRecords((prev) => [
      ...prev,
      {
        companyName: '',
        contactPerson: '',
        mobile: '',
        email: '',
        website: '',
        industry: 'General',
        status: 'New'
      }
    ]);
  };

  const handleDeleteRow = (index: number) => {
    setExtractedRecords((prev) => prev.filter((_, i) => i !== index));
  };

  const handleClose = () => {
    stopCamera();
    setStep('capture');
    setCapturedFiles([]);
    setExtractedRecords([]);
    setExtractError(null);
    setExtractProgress(null);
    setInspectingId(null);
    setInspectZoom(1);
    onClose();
  };

  const handleConfirmAndSend = () => {
    const valid = extractedRecords.filter((r) => r.companyName.trim().length > 0);
    if (valid.length === 0) {
      setExtractError('Please make sure at least one record has a valid Company Name.');
      return;
    }
    onExtracted(valid);
    handleClose();
  };

  const inspectingItem = inspectingId ? capturedFiles.find((f) => f.id === inspectingId) || null : null;

  // Dynamic visual class for crisp A4 / Card guide framing (without any blurring!)
  const getGuideBoxClass = () => {
    switch (frameMode) {
      case 'a4-portrait':
        return 'aspect-[210/297] h-[86%] max-w-[90%] border-2 border-dashed border-cyan-400/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.48)]';
      case 'a4-landscape':
        return 'aspect-[297/210] w-[88%] max-h-[82%] border-2 border-dashed border-cyan-400/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.48)]';
      case 'card':
        return 'aspect-[16/10] w-[76%] sm:w-[64%] max-h-[72%] border-2 border-dashed border-amber-400/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.52)]';
      default:
        return 'inset-4 border border-cyan-400/40';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl h-[94vh] max-h-[920px] flex flex-col overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200 relative">
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-600/30 border border-blue-500/30 text-blue-400 rounded-xl">
              <Sparkles className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-white flex items-center space-x-2">
                <span>Smart A4 Camera & PDF OCR</span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-semibold px-2 py-0.5 rounded-full border border-emerald-500/30">
                  Micro-Text HD Mode
                </span>
              </h3>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                Optical text sharpening + adaptive A4 framing built to read dense sheets, fine print & slightly soft photos.
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* STEP 1: CAPTURE / UPLOAD */}
        {step === 'capture' && (
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
            {/* Mode Switcher + Global Scan Filter Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="flex bg-slate-100 p-1 rounded-xl flex-1">
                <button
                  onClick={() => setActiveTab('upload')}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center space-x-2 transition-all ${
                    activeTab === 'upload'
                      ? 'bg-white text-blue-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Upload className="w-4 h-4" />
                  <span>Upload A4 / Photo / PDF</span>
                </button>
                <button
                  onClick={() => setActiveTab('camera')}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center space-x-2 transition-all ${
                    activeTab === 'camera'
                      ? 'bg-white text-blue-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Camera className="w-4 h-4" />
                  <span>Pro Document Camera</span>
                </button>
              </div>

              {/* Optical Scan Filter Selector */}
              <div className="flex items-center bg-slate-100 p-1 rounded-xl text-[11px] font-bold shrink-0">
                <span className="px-2 text-slate-500 flex items-center gap-1">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Scan Enhance:</span>
                </span>
                {(
                  [
                    { id: 'crisp', label: 'Crisp Text' },
                    { id: 'bw', label: 'B&W Doc' },
                    { id: 'original', label: 'Original' }
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDefaultFilter(opt.id)}
                    className={`px-2.5 py-1.5 rounded-lg transition-all ${
                      defaultFilter === opt.id
                        ? 'bg-slate-900 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* TAB: CAMERA */}
            {activeTab === 'camera' && (
              <div className="space-y-3">
                {/* Framing Preset + Auto-Crop + Native Camera Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                  <div className="flex flex-wrap items-center bg-slate-100 p-1 rounded-xl gap-1 text-[11px] font-bold">
                    {(
                      [
                        { id: 'a4-portrait', label: 'A4 Portrait' },
                        { id: 'a4-landscape', label: 'A4 Wide' },
                        { id: 'card', label: 'Visiting Card' },
                        { id: 'free', label: 'Full Frame' }
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setFrameMode(mode.id)}
                        className={`px-2.5 py-1 rounded-lg transition-all ${
                          frameMode === mode.id
                            ? 'bg-blue-600 text-white shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {frameMode !== 'free' && (
                      <button
                        type="button"
                        onClick={() => setAutoCropToGuide((prev) => !prev)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border flex items-center gap-1.5 transition-all ${
                          autoCropToGuide
                            ? 'bg-cyan-50 border-cyan-300 text-cyan-800'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                        title="Automatically crops outside clutter so OCR locks 100% onto A4 text"
                      >
                        <Crop className="w-3.5 h-3.5" />
                        <span>Auto-Crop Frame</span>
                      </button>
                    )}

                    {/* Native 12MP–48MP Phone Camera Shortcut */}
                    <button
                      type="button"
                      onClick={() => nativeCameraInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1.5 transition-colors"
                      title="Opens your phone's full HDR / macro camera app for maximum micro-text clarity"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Phone Hi-Res Camera</span>
                    </button>
                    <input
                      ref={nativeCameraInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleNativeCameraCapture}
                      className="hidden"
                    />
                  </div>
                </div>

                {/* Crystal-Clear Scanner Viewport Container */}
                <div
                  onClick={handleTapToFocus}
                  className="relative bg-slate-950 rounded-2xl overflow-hidden w-full h-[360px] sm:h-[450px] md:h-[500px] flex items-center justify-center border border-slate-800 shadow-2xl select-none cursor-crosshair"
                >
                  <video
                    ref={videoRef}
                    playsInline
                    autoPlay
                    muted
                    style={
                      !hardwareZoomRange && zoomLevel > 1
                        ? { transform: `scale(${zoomLevel})`, transition: 'transform 120ms ease-out' }
                        : undefined
                    }
                    className="w-full h-full object-contain bg-slate-950"
                  />
                  <canvas ref={canvasRef} className="hidden" />

                  {/* Shutter Flash Feedback */}
                  {isFlashing && (
                    <div className="absolute inset-0 bg-white z-30 animate-out fade-out duration-200 pointer-events-none" />
                  )}

                  {/* Tap-to-Focus Animation Reticle */}
                  {focusReticle && (
                    <div
                      style={{ left: focusReticle.x - 28, top: focusReticle.y - 28 }}
                      className="absolute w-14 h-14 border-2 border-amber-400 rounded-xl pointer-events-none z-20 flex items-center justify-center animate-ping"
                    >
                      <Focus className="w-4 h-4 text-amber-300" />
                    </div>
                  )}

                  {/* Top Telemetry Overlay */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-10">
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 bg-slate-900/85 text-cyan-300 text-[11px] font-mono font-bold rounded-full border border-cyan-500/30 flex items-center space-x-1.5 shadow-md">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        <span>{streamInfo}</span>
                      </span>
                      <span className="hidden md:inline-flex px-2.5 py-1 bg-slate-900/80 text-slate-300 text-[10px] font-semibold rounded-full border border-slate-700">
                        Tap page to refocus
                      </span>
                    </div>

                    {capturedFiles.length > 0 && (
                      <span className="px-3 py-1 bg-emerald-600 text-white text-[11px] font-bold rounded-full shadow-lg border border-emerald-400">
                        {capturedFiles.length} Page(s) Queued
                      </span>
                    )}
                  </div>

                  {/* Sharpness-Preserving Scan Guide Overlay (ZERO blur inside box) */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
                    <div
                      ref={guideBoxRef}
                      className={`relative rounded-xl flex flex-col items-center justify-end pb-3 transition-all duration-150 ${getGuideBoxClass()}`}
                    >
                      {/* Corner Brackets */}
                      <div className="absolute -top-0.5 -left-0.5 w-7 h-7 border-t-4 border-l-4 border-cyan-300 rounded-tl-xl" />
                      <div className="absolute -top-0.5 -right-0.5 w-7 h-7 border-t-4 border-r-4 border-cyan-300 rounded-tr-xl" />
                      <div className="absolute -bottom-0.5 -left-0.5 w-7 h-7 border-b-4 border-l-4 border-cyan-300 rounded-bl-xl" />
                      <div className="absolute -bottom-0.5 -right-0.5 w-7 h-7 border-b-4 border-r-4 border-cyan-300 rounded-br-xl" />

                      <span className="bg-slate-900/85 text-cyan-200 text-[10px] sm:text-[11px] font-bold px-3.5 py-1 rounded-full border border-cyan-400/40 shadow-md">
                        {frameMode === 'a4-portrait' && 'Fit Vertical A4 Sheet Inside Corner Brackets'}
                        {frameMode === 'a4-landscape' && 'Fit Wide A4 Table / Register Inside Brackets'}
                        {frameMode === 'card' && 'Fill Frame With Business Card'}
                        {frameMode === 'free' && 'Full Sensor Capture Active'}
                      </span>
                    </div>
                  </div>

                  {/* Zoom Pill + Bottom Controls Bar */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute bottom-3 left-3 right-3 flex flex-col items-center gap-2.5 z-20"
                  >
                    {/* Zoom Selector */}
                    <div className="flex items-center gap-1.5 bg-slate-900/85 px-2.5 py-1 rounded-full border border-slate-700 text-[11px] font-bold text-slate-200 shadow-lg">
                      <ZoomIn className="w-3.5 h-3.5 text-cyan-400" />
                      {[1, 1.5, 2, 2.5].map((z) => {
                        const maxZ = hardwareZoomRange ? hardwareZoomRange.max : 2.5;
                        if (z > maxZ && z !== 1) return null;
                        return (
                          <button
                            key={z}
                            type="button"
                            onClick={() => handleZoomChange(z)}
                            className={`px-2 py-0.5 rounded-full transition-colors ${
                              Math.abs(zoomLevel - z) < 0.15
                                ? 'bg-cyan-500 text-slate-950'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {z}x
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-center space-x-3">
                      <button
                        type="button"
                        onClick={() => setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'))}
                        className="p-3 bg-slate-900/90 hover:bg-slate-800 text-white rounded-full border border-slate-700 transition-transform active:scale-90 shadow-lg"
                        title="Switch Front / Rear Camera"
                      >
                        <FlipHorizontal className="w-5 h-5 text-slate-200" />
                      </button>

                      <button
                        type="button"
                        onClick={handleSnapPhoto}
                        disabled={!isCameraActive || isSnapping}
                        className="px-7 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 active:bg-blue-700 text-white font-extrabold text-sm rounded-full shadow-2xl flex items-center space-x-2 border-2 border-blue-300 active:scale-95 transition-all cursor-pointer"
                      >
                        {isSnapping ? (
                          <RefreshCw className="w-5 h-5 animate-spin" />
                        ) : (
                          <Camera className="w-5 h-5" />
                        )}
                        <span>{isSnapping ? 'Enhancing Scan...' : 'Capture Sharp Scan'}</span>
                      </button>

                      {hasTorch && (
                        <button
                          type="button"
                          onClick={handleToggleTorch}
                          className={`p-3 rounded-full border transition-transform active:scale-90 shadow-lg ${
                            torchOn
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : 'bg-slate-900/90 hover:bg-slate-800 text-white border-slate-700'
                          }`}
                          title={torchOn ? 'Turn Off Flash Light' : 'Turn On Flash Light for Micro Text'}
                        >
                          {torchOn ? <Zap className="w-5 h-5" /> : <ZapOff className="w-5 h-5" />}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {cameraError && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-2">
                      <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                      <span>{cameraError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => nativeCameraInputRef.current?.click()}
                      className="px-3 py-1.5 bg-amber-600 text-white font-bold rounded-lg text-[11px] shrink-0"
                    >
                      Open Camera App
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* TAB: UPLOAD */}
            {activeTab === 'upload' && (
              <div className="space-y-3">
                <div className="border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-2xl p-6 sm:p-8 bg-slate-50 hover:bg-blue-50/20 transition-all text-center relative cursor-pointer">
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg, image/png, image/webp, image/heic, application/pdf"
                    onChange={handleFileUpload}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                  <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-xs">
                    <Upload className="w-6 h-6" />
                  </div>
                  <p className="text-xs sm:text-sm font-bold text-slate-800">
                    Click to select or drag & drop A4 scans, photos, or PDFs
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Automatically optimizes resolution (up to 2048px) & sharpens small/soft text for fast AI OCR. Supports .jpg, .png, .webp & multi-page .pdf
                  </p>
                </div>

                {/* Quick Mobile Native Camera option directly from Upload tab too */}
                <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="text-[11px] text-slate-600">
                    <span className="font-bold text-slate-800">Scanning a printed A4 sheet on phone?</span>{' '}
                    Use native HDR macro camera or switch to Pro Document Camera.
                  </div>
                  <label className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-[11px] font-bold text-slate-800 flex items-center gap-1.5 cursor-pointer shrink-0">
                    <Smartphone className="w-3.5 h-3.5 text-blue-600" />
                    <span>Snap with Phone</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleNativeCameraCapture}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* GALLERY OF CAPTURED SCANS WITH PER-ITEM ENHANCE CONTROLS */}
            {capturedFiles.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Ready for AI OCR ({capturedFiles.length} Page{capturedFiles.length > 1 ? 's' : ''}) — Click magnifying glass to verify fine print
                  </span>
                  <button
                    onClick={() => setCapturedFiles([])}
                    className="text-[11px] font-semibold text-rose-600 hover:underline"
                  >
                    Clear All
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-60 overflow-y-auto p-1">
                  {capturedFiles.map((file) => (
                    <div
                      key={file.id}
                      className="relative bg-slate-50 rounded-xl border border-slate-200 overflow-hidden shadow-2xs p-2.5 flex items-center gap-3"
                    >
                      {/* Thumbnail */}
                      <div className="relative w-20 h-24 shrink-0 rounded-lg overflow-hidden bg-slate-200 border border-slate-200">
                        {file.preview === 'pdf_placeholder' ? (
                          <div className="w-full h-full bg-rose-50 flex flex-col items-center justify-center text-rose-600">
                            <FileText className="w-7 h-7" />
                            <span className="text-[9px] font-bold mt-1">PDF</span>
                          </div>
                        ) : (
                          <>
                            <img
                              src={file.preview}
                              alt={file.name}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setInspectZoom(1);
                                setInspectingId(file.id);
                              }}
                              className="absolute bottom-1 right-1 p-1 bg-slate-900/80 hover:bg-slate-900 text-white rounded-md shadow-xs"
                              title="Zoom & Inspect Micro-Text"
                            >
                              <Maximize2 className="w-3 h-3" />
                            </button>
                          </>
                        )}
                        {file.isProcessing && (
                          <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center">
                            <RefreshCw className="w-4 h-4 text-white animate-spin" />
                          </div>
                        )}
                      </div>

                      {/* Metadata & Quick Filter Controls */}
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-start justify-between gap-1">
                          <p className="text-xs font-bold text-slate-800 truncate">{file.name}</p>
                          <button
                            type="button"
                            onClick={() => removeFile(file.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors shrink-0"
                            title="Remove file"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {file.mimeType !== 'application/pdf' && (
                          <>
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                              {file.width && file.height && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700 font-mono">
                                  {file.width}×{file.height}
                                </span>
                              )}
                              {file.sharpnessLabel && (
                                <span
                                  className={`px-1.5 py-0.5 rounded font-semibold ${
                                    file.sharpnessLabel === 'Sharp Focus'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : file.sharpnessLabel === 'Good Clarity'
                                      ? 'bg-blue-100 text-blue-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {file.sharpnessLabel}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1 pt-0.5">
                              {(['crisp', 'bw', 'original'] as ScanFilterMode[]).map((mode) => (
                                <button
                                  key={mode}
                                  type="button"
                                  disabled={file.isProcessing}
                                  onClick={() => handleChangeItemFilter(file, mode)}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                                    file.filterMode === mode
                                      ? 'bg-slate-900 text-white border-slate-900'
                                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                                  }`}
                                >
                                  {mode === 'crisp' ? 'Crisp' : mode === 'bw' ? 'B&W' : 'Orig'}
                                </button>
                              ))}

                              <button
                                type="button"
                                disabled={file.isProcessing}
                                onClick={() => handleRotateItem(file)}
                                className="p-1 bg-white text-slate-600 border border-slate-200 hover:border-slate-400 rounded"
                                title="Rotate 90°"
                              >
                                <RotateCw className="w-3 h-3" />
                              </button>
                            </div>
                          </>
                        )}

                        {file.mimeType === 'application/pdf' && (
                          <p className="text-[10px] text-slate-500">
                            Native multi-page PDF OCR enabled
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* OCR Speed Mode & Custom AI Prompt Guidance */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="sm:col-span-2 space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  Optional Extraction Notes / Column Hints
                </label>
                <input
                  type="text"
                  placeholder="e.g. '2-column exhibitor list', 'Extract +91 numbers and websites'"
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  AI OCR Speed / Accuracy Mode
                </label>
                <div className="flex bg-slate-100 p-1 rounded-xl text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setDeepScan(false)}
                    className={`flex-1 py-1.5 px-2 rounded-lg transition-all ${
                      !deepScan
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Fast HD
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeepScan(true)}
                    className={`flex-1 py-1.5 px-2 rounded-lg transition-all ${
                      deepScan
                        ? 'bg-slate-900 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    title="Extra reasoning pass for severely blurred or handwritten sheets"
                  >
                    Deep Blur
                  </button>
                </div>
              </div>
            </div>

            {extractError && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <span>{extractError}</span>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: REVIEW & EDIT EXTRACTED RECORDS */}
        {step === 'review' && (
          <div className="p-5 overflow-y-auto space-y-4 flex-1">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h4 className="text-sm font-bold text-slate-800 flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  <span>AI Extraction Complete ({extractedRecords.length} Records)</span>
                </h4>
                <p className="text-xs text-slate-500">
                  Review or fine-tune any extracted row before importing into your workspace database.
                </p>
              </div>

              <button
                onClick={handleAddBlankRow}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg flex items-center space-x-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Record</span>
              </button>
            </div>

            {/* Editable Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[54vh] overflow-y-auto overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[780px]">
                <thead className="bg-slate-100 text-slate-600 font-bold border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="px-3 py-2">Company Name *</th>
                    <th className="px-3 py-2">Contact Person</th>
                    <th className="px-3 py-2">Mobile Number</th>
                    <th className="px-3 py-2">Email</th>
                    <th className="px-3 py-2">Website</th>
                    <th className="px-3 py-2">Industry</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-2 py-2 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {extractedRecords.map((rec, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/80">
                      <td className="px-3 py-1.5">
                        <input
                          type="text"
                          value={rec.companyName}
                          onChange={(e) => handleUpdateRecord(idx, 'companyName', e.target.value)}
                          placeholder="Company Name"
                          className="w-full px-2 py-1 border border-slate-200 rounded-md text-xs font-bold text-slate-800 bg-white"
                        />
                      </td>
                      <td className="px-3 py-1.5">
                        <input
                          type="text"
                          value={rec.contactPerson}
                          onChange={(e) => handleUpdateRecord(idx, 'contactPerson', e.target.value)}
                          placeholder="Contact Person"
                          className="w-full px-2 py-1 border border-slate-200 rounded-md text-xs text-slate-700 bg-white"
                        />
                      </td>
                      <td className="px-3 py-1.5">
                        <input
                          type="text"
                          value={rec.mobile}
                          onChange={(e) => handleUpdateRecord(idx, 'mobile', e.target.value)}
                          placeholder="Mobile / Phone"
                          className="w-full px-2 py-1 border border-slate-200 rounded-md text-xs font-mono text-slate-700 bg-white"
                        />
                      </td>
                      <td className="px-3 py-1.5">
                        <input
                          type="text"
                          value={rec.email}
                          onChange={(e) => handleUpdateRecord(idx, 'email', e.target.value)}
                          placeholder="Email Address"
                          className="w-full px-2 py-1 border border-slate-200 rounded-md text-xs text-slate-700 bg-white"
                        />
                      </td>
                      <td className="px-3 py-1.5">
                        <input
                          type="text"
                          value={rec.website || ''}
                          onChange={(e) => handleUpdateRecord(idx, 'website', e.target.value)}
                          placeholder="https://..."
                          className="w-full px-2 py-1 border border-slate-200 rounded-md text-xs text-slate-700 bg-white"
                        />
                      </td>
                      <td className="px-3 py-1.5">
                        <input
                          type="text"
                          value={rec.industry}
                          onChange={(e) => handleUpdateRecord(idx, 'industry', e.target.value)}
                          placeholder="Industry"
                          className="w-full px-2 py-1 border border-slate-200 rounded-md text-xs text-slate-700 bg-white"
                        />
                      </td>
                      <td className="px-3 py-1.5">
                        <select
                          value={rec.status}
                          onChange={(e) => handleUpdateRecord(idx, 'status', e.target.value as any)}
                          className="w-full px-2 py-1 border border-slate-200 rounded-md text-xs font-semibold text-blue-700 bg-white"
                        >
                          <option value="New">New</option>
                          <option value="Won">Won</option>
                          <option value="Lost">Lost</option>
                        </select>
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        <button
                          onClick={() => handleDeleteRow(idx)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors"
                          title="Delete row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* IN-MODAL HIGH-RES MAGNIFIER & SCAN INSPECTOR OVERLAY */}
        {inspectingItem && (
          <div className="absolute inset-0 z-40 bg-slate-950/95 flex flex-col">
            <div className="px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-white">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold">{inspectingItem.name}</span>
                {inspectingItem.width && inspectingItem.height && (
                  <span className="text-[11px] font-mono text-slate-400">
                    {inspectingItem.width}×{inspectingItem.height}px
                  </span>
                )}
                {inspectingItem.sharpnessLabel && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      inspectingItem.sharpnessLabel === 'Sharp Focus'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : inspectingItem.sharpnessLabel === 'Good Clarity'
                        ? 'bg-blue-500/20 text-blue-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {inspectingItem.sharpnessLabel}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['crisp', 'bw', 'original'] as ScanFilterMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={inspectingItem.isProcessing}
                    onClick={() => handleChangeItemFilter(inspectingItem, mode)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                      inspectingItem.filterMode === mode
                        ? 'bg-blue-600 border-blue-400 text-white'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                    }`}
                  >
                    {mode === 'crisp' ? 'Crisp Text' : mode === 'bw' ? 'B&W Doc Scan' : 'Original'}
                  </button>
                ))}

                {inspectingItem.cropRect && (
                  <button
                    type="button"
                    disabled={inspectingItem.isProcessing}
                    onClick={() => handleToggleItemCrop(inspectingItem)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 ${
                      inspectingItem.useCrop
                        ? 'bg-cyan-600 border-cyan-400 text-white'
                        : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    <Crop className="w-3.5 h-3.5" />
                    <span>{inspectingItem.useCrop ? 'Cropped' : 'Full Frame'}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={inspectingItem.isProcessing}
                  onClick={() => handleRotateItem(inspectingItem)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 flex items-center gap-1"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Rotate</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInspectZoom((prev) => (prev === 1 ? 2 : prev === 2 ? 3 : 1))}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-900 border border-slate-700 text-cyan-300 hover:bg-slate-800 flex items-center gap-1"
                >
                  {inspectZoom === 3 ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                  <span>Zoom {inspectZoom}x</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInspectingId(null)}
                  className="px-3 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Done</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto flex items-center justify-center p-4">
              {inspectingItem.isProcessing ? (
                <div className="flex flex-col items-center gap-2 text-slate-300 text-xs">
                  <RefreshCw className="w-7 h-7 animate-spin text-blue-400" />
                  <span>Applying optical sharpening filter...</span>
                </div>
              ) : (
                <img
                  src={inspectingItem.data}
                  alt={inspectingItem.name}
                  onClick={() => setInspectZoom((prev) => (prev === 1 ? 2 : prev === 2 ? 3 : 1))}
                  style={{
                    width: inspectZoom === 1 ? 'auto' : `${inspectZoom * 85}%`,
                    maxHeight: inspectZoom === 1 ? '100%' : 'none',
                    maxWidth: inspectZoom === 1 ? '100%' : 'none'
                  }}
                  className="rounded-lg shadow-2xl cursor-zoom-in object-contain"
                />
              )}
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          {step === 'capture' ? (
            <>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-200 hover:bg-slate-300 rounded-xl"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleRunAiExtraction}
                disabled={isExtracting || capturedFiles.length === 0}
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-sm flex items-center space-x-2 transition-transform active:scale-98"
              >
                {isExtracting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>
                      {extractProgress?.message || 'Gemini AI Reading Document...'}
                      {extractElapsedSec > 0 ? ` (${extractElapsedSec}s)` : ''}
                    </span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-blue-200" />
                    <span>
                      Extract {capturedFiles.length} Page(s) ({deepScan ? 'Deep Blur OCR' : 'Fast HD OCR'})
                    </span>
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep('capture')}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-200 hover:bg-slate-300 rounded-xl"
              >
                Back to Capture
              </button>

              <button
                type="button"
                onClick={handleConfirmAndSend}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center space-x-2"
              >
                <FileCheck className="w-4 h-4" />
                <span>Validate & Import {extractedRecords.length} Record(s)</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
